import React, { useState, useEffect, useRef } from 'react';
import { Character, ChatMessage, GameState, DMResponse, Skill } from '../types';
import DiceRoller from './DiceRoller';
import { processTurn, generateSceneImage, createBalancedSkill } from '../services/aiService';

interface GameInterfaceProps {
  character: Character;
  messages: ChatMessage[];
  gameState: GameState;
  onUpdateState: (newState: Partial<GameState>) => void;
  onUpdateCharacter: (newChar: Character) => void;
  onAddMessage: (msg: ChatMessage) => void;
}

const GameInterface: React.FC<GameInterfaceProps> = ({
  character,
  messages,
  gameState,
  onUpdateState,
  onUpdateCharacter,
  onAddMessage
}) => {
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [suggestedActions, setSuggestedActions] = useState<string[]>([]);
  const [showSkillModal, setShowSkillModal] = useState(false);
  const [skillIdea, setSkillIdea] = useState('');
  const [isCreatingSkill, setIsCreatingSkill] = useState(false);
  
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, messages.length]);

  const handleAction = async (action: string, rollResult?: number) => {
    if (isProcessing) return;
    setIsProcessing(true);

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      content: rollResult ? `${action} (Rolou ${rollResult})` : action,
    };
    onAddMessage(userMsg);
    setInputText('');
    setSuggestedActions([]);

    try {
        const historyStrings = messages.filter(m => m.type !== 'info').slice(-5).map(m => `${m.sender}: ${m.content}`);
        const dmResponse: DMResponse = await processTurn(
            action, 
            character, 
            historyStrings, 
            gameState.worldContext, 
            rollResult
        );

        const updatedChar = { ...character };
        updatedChar.hp = Math.min(updatedChar.maxHp, Math.max(0, updatedChar.hp + dmResponse.hp_change));
        updatedChar.mana = Math.min(updatedChar.maxMana, Math.max(0, updatedChar.mana + (dmResponse.mp_change || 0)));
        updatedChar.xp += dmResponse.xp_change;
        
        if (dmResponse.inventory_add?.length) {
            updatedChar.inventory = [...updatedChar.inventory, ...dmResponse.inventory_add];
        }
        if (dmResponse.inventory_remove?.length) {
            updatedChar.inventory = updatedChar.inventory.filter(i => !dmResponse.inventory_remove.includes(i));
        }
        if (dmResponse.equipment_update) {
            updatedChar.equipment = { ...updatedChar.equipment, ...dmResponse.equipment_update } as any;
        }

        if (updatedChar.xp >= updatedChar.level * 1000) {
            updatedChar.level += 1;
            updatedChar.maxHp += 10;
            updatedChar.maxMana += 10;
            updatedChar.hp = updatedChar.maxHp;
            updatedChar.mana = updatedChar.maxMana;
            onAddMessage({ id: 'lvlup', sender: 'system', content: `SUBIU DE NÍVEL! HP/MP Aumentados!` });
        }

        onUpdateCharacter(updatedChar);
        onUpdateState({
            isCombat: dmResponse.is_combat,
            locationName: dmResponse.location_update || gameState.locationName,
            lastTurnSummary: dmResponse.narrative.substring(0, 50) + "...",
            worldContext: dmResponse.world_context_update || gameState.worldContext
        });

        setSuggestedActions(dmResponse.suggested_actions || []);

        const dmMsg: ChatMessage = {
            id: (Date.now() + 1).toString(),
            sender: 'dm',
            content: dmResponse.narrative
        };
        onAddMessage(dmMsg);

        if (dmResponse.visual_description) {
           const imageUrl = await generateSceneImage(dmResponse.visual_description);
           if (imageUrl) {
               onAddMessage({
                   id: (Date.now() + 2).toString(),
                   sender: 'dm',
                   content: '',
                   imageUrl: imageUrl
               });
           }
        }

    } catch (err) {
        onAddMessage({ id: 'err', sender: 'system', content: "Erro na conexão." });
    } finally {
        setIsProcessing(false);
    }
  };

  const handleCreateSkill = async () => {
    if (!skillIdea.trim()) return;
    setIsCreatingSkill(true);
    
    try {
        const newSkill = await createBalancedSkill(skillIdea, character.level, character.class);
        if (newSkill) {
            const updatedChar = { ...character, skills: [...character.skills, newSkill] };
            onUpdateCharacter(updatedChar);
            setShowSkillModal(false);
            setSkillIdea('');
            onAddMessage({ 
                id: Date.now().toString(), 
                sender: 'system', 
                content: `**NOVA HABILIDADE CRIADA:** ${newSkill.name}\n${newSkill.description}\nCusto: ${newSkill.cost} | Cooldown: ${newSkill.cooldown}` 
            });
        }
    } catch (e) {
        console.error(e);
    } finally {
        setIsCreatingSkill(false);
    }
  };

  const handleDiceRoll = (value: number, sides: number) => {
    const action = inputText.trim() || `Rolar D${sides}`;
    handleAction(action, value);
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-900 overflow-hidden text-slate-200 font-lato">
      
      {/* LEFT COLUMN: CHAT */}
      <div className="flex-1 flex flex-col h-full relative">
        <div className="bg-slate-950 p-4 border-b border-amber-900/50 flex justify-between items-center shadow-md z-10">
          <div>
            <h2 className="text-amber-500 font-cinzel text-xl drop-shadow-md">{gameState.locationName || "Desconhecido"}</h2>
            <span className="text-xs text-slate-400 uppercase tracking-widest flex items-center gap-2">
                {gameState.isCombat ? "⚔️ COMBATE ATIVO" : "🕊️ EXPLORAÇÃO LIVRE"}
            </span>
          </div>
          <div className="text-right hidden sm:block">
             <div className="text-slate-500 text-xs uppercase tracking-widest">Turno de</div>
             <div className="text-amber-100 font-cinzel">{character.name}</div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 scrollbar-hide bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-800 to-slate-900">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex w-full ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.sender === 'dm' && !msg.imageUrl && (
                 <div className="flex-shrink-0 mr-3 mt-1">
                     <div className="w-10 h-10 rounded-full bg-slate-800 border-2 border-amber-700 flex items-center justify-center overflow-hidden">
                        <span className="text-xl">🧙‍♂️</span>
                     </div>
                 </div>
              )}
              <div className={`max-w-[90%] md:max-w-[75%] flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                {msg.content && (
                    <div className={`p-4 rounded-lg text-lg leading-relaxed shadow-lg relative ${msg.sender === 'user' ? 'bg-slate-700 text-slate-100 rounded-tr-none border border-slate-600' : msg.sender === 'system' ? 'bg-transparent text-emerald-400 text-center w-full text-sm font-bold uppercase tracking-widest border-y border-emerald-900 py-2' : 'bg-slate-800 text-slate-200 rounded-tl-none border-l-2 border-amber-600'}`}>
                        {msg.content.split('\n').map((line, i) => (
                            <p key={i} className="mb-2 last:mb-0" dangerouslySetInnerHTML={{ __html: line.replace(/\*\*(.*?)\*\*/g, '<strong class="text-amber-400">$1</strong>') }}></p>
                        ))}
                    </div>
                )}
                {msg.imageUrl && (
                    <div className="mt-2 rounded-lg overflow-hidden border-2 border-amber-900/50 shadow-2xl max-w-md">
                        <img src={msg.imageUrl} alt="Scene" className="w-full h-auto animate-fade-in" />
                    </div>
                )}
              </div>
              {msg.sender === 'user' && (
                 <div className="flex-shrink-0 ml-3 mt-1">
                     <div className="w-10 h-10 rounded-full bg-amber-900 border-2 border-slate-500 flex items-center justify-center overflow-hidden">
                        {character.portraitUrl ? (
                            <img src={character.portraitUrl} alt="Hero" className="w-full h-full object-cover" />
                        ) : (
                            <span className="text-xl">👤</span>
                        )}
                     </div>
                 </div>
              )}
            </div>
          ))}
          {isProcessing && (
            <div className="flex items-center gap-3 text-amber-500/70 p-4 animate-pulse">
               <span className="text-2xl">⏳</span>
               <span className="font-cinzel text-sm">O mundo está agindo...</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="bg-slate-950 p-4 border-t border-slate-800 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] z-20">
           {suggestedActions.length > 0 && !isProcessing && (
             <div className="flex gap-2 mb-3 overflow-x-auto pb-2 scrollbar-hide">
               {suggestedActions.map((action, idx) => (
                 <button key={idx} onClick={() => handleAction(action)} className="whitespace-nowrap px-4 py-1.5 bg-slate-900 border border-amber-900 text-amber-500 text-xs uppercase tracking-wider font-bold rounded hover:bg-amber-900/30 hover:border-amber-500 transition-colors flex-shrink-0">
                   {action}
                 </button>
               ))}
             </div>
           )}
           <div className="flex gap-2">
            <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !isProcessing && handleAction(inputText)} placeholder="Sua ação..." className="flex-1 bg-slate-900 text-slate-200 p-4 rounded border border-slate-700 focus:border-amber-600 focus:outline-none placeholder-slate-600 font-serif" disabled={isProcessing} />
            <button onClick={() => handleAction(inputText)} disabled={isProcessing || !inputText.trim()} className="bg-amber-700 hover:bg-amber-600 text-white px-6 rounded font-bold font-cinzel transition-colors disabled:opacity-30 disabled:cursor-not-allowed border border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.2)]">
              AGIR
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: RPG SHEET */}
      <div className="hidden lg:flex w-96 bg-slate-950 border-l border-slate-800 flex-col overflow-y-auto shadow-2xl z-20">
        <div className="p-6 space-y-6">
           {/* PORTRAIT IN SHEET */}
           <div className="flex flex-col items-center">
              <div className="w-32 h-32 rounded-full border-4 border-amber-700 shadow-[0_0_20px_rgba(180,83,9,0.4)] overflow-hidden mb-3 bg-slate-900">
                  {character.portraitUrl ? (
                      <img src={character.portraitUrl} alt={character.name} className="w-full h-full object-cover" />
                  ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl">👤</div>
                  )}
              </div>
              <h3 className="text-amber-500 font-cinzel text-3xl mb-1 drop-shadow-sm text-center">{character.name}</h3>
              <div className="text-slate-500 text-xs uppercase tracking-[0.2em]">{character.class} | LVL {character.level}</div>
           </div>
           
           <div className="space-y-3">
             <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>VIDA</span>
                    <span>{character.hp} / {character.maxHp}</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-red-600 transition-all duration-500" style={{ width: `${(character.hp / character.maxHp) * 100}%` }}></div>
                </div>
             </div>
             <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>MANA</span>
                    <span>{character.mana} / {character.maxMana}</span>
                </div>
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all duration-500" style={{ width: `${(character.mana / character.maxMana) * 100}%` }}></div>
                </div>
             </div>
             <div>
                <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>EXPERIÊNCIA</span>
                    <span>{character.xp}</span>
                </div>
                <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 transition-all duration-500" style={{ width: `${(character.xp % 1000) / 10}%` }}></div>
                </div>
             </div>
           </div>

           {/* Skills Section */}
           <div>
               <div className="flex justify-between items-center border-b border-slate-800 pb-2 mb-3">
                   <h4 className="text-amber-500/80 font-cinzel text-lg">Habilidades</h4>
                   <button onClick={() => setShowSkillModal(true)} className="text-xs bg-slate-800 hover:bg-amber-800 text-amber-500 px-2 py-1 rounded border border-amber-900 transition-colors">
                       + CRIAR
                   </button>
               </div>
               <div className="space-y-2">
                   {character.skills.map((skill, idx) => (
                       <div key={idx} onClick={() => setInputText(`Usar skill: ${skill.name}`)} className="bg-slate-900 p-2 rounded border border-slate-800 hover:border-blue-500 cursor-pointer transition-colors group">
                           <div className="flex justify-between text-slate-200 font-bold text-sm">
                               <span className="group-hover:text-blue-400">{skill.name}</span>
                               <span className="text-xs text-slate-500 bg-slate-950 px-1 rounded">{skill.cost}</span>
                           </div>
                           <div className="text-xs text-slate-500 mt-1 leading-tight">{skill.description}</div>
                       </div>
                   ))}
                   {character.skills.length === 0 && <p className="text-xs text-slate-600 italic text-center">Nenhuma habilidade criada.</p>}
               </div>
           </div>

           {/* Equipment Grid */}
           <div>
               <h4 className="text-amber-500/80 font-cinzel text-lg mb-4 border-b border-slate-800 pb-1">Equipamento</h4>
               <div className="space-y-3">
                   <div className="flex items-center gap-3 p-2 bg-slate-900 rounded border border-slate-800">
                       <div className="w-8 h-8 flex items-center justify-center bg-slate-800 rounded text-slate-500 text-lg">⚔️</div>
                       <div>
                           <div className="text-[10px] text-slate-500 uppercase">Arma</div>
                           <div className="text-slate-200 text-sm font-bold">{character.equipment.weapon}</div>
                       </div>
                   </div>
                   <div className="flex items-center gap-3 p-2 bg-slate-900 rounded border border-slate-800">
                       <div className="w-8 h-8 flex items-center justify-center bg-slate-800 rounded text-slate-500 text-lg">🛡️</div>
                       <div>
                           <div className="text-[10px] text-slate-500 uppercase">Armadura</div>
                           <div className="text-slate-200 text-sm font-bold">{character.equipment.armor}</div>
                       </div>
                   </div>
                   <div className="flex items-center gap-3 p-2 bg-slate-900 rounded border border-slate-800">
                       <div className="w-8 h-8 flex items-center justify-center bg-slate-800 rounded text-slate-500 text-lg">🧿</div>
                       <div>
                           <div className="text-[10px] text-slate-500 uppercase">Amuleto</div>
                           <div className="text-slate-200 text-sm font-bold">{character.equipment.accessory}</div>
                       </div>
                   </div>
               </div>
           </div>

           <DiceRoller onRoll={handleDiceRoll} disabled={isProcessing} />

           <div>
             <h4 className="text-amber-500/80 font-cinzel text-lg mb-3 border-b border-slate-800 pb-2">Mochila</h4>
             <ul className="space-y-1 text-sm text-slate-400 max-h-32 overflow-y-auto pr-2 custom-scroll">
               {character.inventory.map((item, i) => (
                 <li key={i} className="flex items-start gap-2 py-1 border-b border-slate-900 last:border-0">
                   <span className="text-amber-700 mt-1">▪</span>
                   {item}
                 </li>
               ))}
               {character.inventory.length === 0 && <li className="italic text-slate-700">Vazio...</li>}
             </ul>
           </div>
        </div>
      </div>

      {/* CREATE SKILL MODAL */}
      {showSkillModal && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
              <div className="bg-slate-900 border-2 border-amber-600 rounded-lg max-w-lg w-full p-6 shadow-2xl">
                  <h3 className="text-2xl font-cinzel text-amber-500 mb-2">Forjar Habilidade</h3>
                  <p className="text-slate-400 text-sm mb-4">Descreva sua ideia. O sistema irá balanceá-la para seu nível atual.</p>
                  
                  <textarea
                    value={skillIdea}
                    onChange={(e) => setSkillIdea(e.target.value)}
                    placeholder="Ex: Uma bola de fogo azul que queima inimigos e cura meus aliados próximos..."
                    className="w-full h-32 bg-slate-800 border border-slate-600 rounded p-3 text-white mb-4 focus:border-amber-500 focus:outline-none"
                    disabled={isCreatingSkill}
                  />

                  <div className="flex justify-end gap-3">
                      <button 
                        onClick={() => setShowSkillModal(false)}
                        className="px-4 py-2 text-slate-400 hover:text-white"
                        disabled={isCreatingSkill}
                      >
                          Cancelar
                      </button>
                      <button 
                        onClick={handleCreateSkill}
                        disabled={!skillIdea.trim() || isCreatingSkill}
                        className="bg-amber-700 hover:bg-amber-600 text-white px-6 py-2 rounded font-bold font-cinzel disabled:opacity-50"
                      >
                          {isCreatingSkill ? "Balanceando..." : "Criar"}
                      </button>
                  </div>
              </div>
          </div>
      )}
    </div>
  );
};

export default GameInterface;