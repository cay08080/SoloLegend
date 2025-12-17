import React, { useState } from 'react';
import { Character, CharacterClass } from '../types';
import { generateCharacterPortrait } from '../services/aiService';

interface CharacterCreatorProps {
  onCreate: (char: Character) => void;
}

const CharacterCreator: React.FC<CharacterCreatorProps> = ({ onCreate }) => {
  const [formData, setFormData] = useState({
    name: '',
    race: '',
    gender: '',
    appearance: '',
    backstory: ''
  });
  const [selectedClass, setSelectedClass] = useState<CharacterClass>(CharacterClass.WARRIOR);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isGeneratingImg, setIsGeneratingImg] = useState(false);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleGeneratePreview = async () => {
    if (!formData.race && !formData.appearance) return;
    
    setIsGeneratingImg(true);
    const details = `Race: ${formData.race}, Class: ${selectedClass}, Gender: ${formData.gender}. Appearance: ${formData.appearance || 'Epic hero'}.`;
    
    try {
        const url = await generateCharacterPortrait(details);
        if (url) setPreviewImage(url);
    } catch (e) {
        console.error("Failed to generate preview");
    } finally {
        setIsGeneratingImg(false);
    }
  };

  const handleCreate = () => {
    if (!formData.name.trim() || !formData.race.trim()) return;

    let attributes = { strength: 10, dexterity: 10, intelligence: 10, wisdom: 10 };
    let hp = 20;
    let mana = 10;
    let equipment = { weapon: 'Punhos', armor: 'Roupas Comuns', accessory: 'Nenhum' };

    switch (selectedClass) {
      case CharacterClass.WARRIOR:
        attributes = { strength: 16, dexterity: 12, intelligence: 8, wisdom: 10 };
        hp = 35;
        mana = 10;
        equipment = { weapon: 'Espada Bastarda', armor: 'Cota de Malha Velha', accessory: 'Medalhão de Ferro' };
        break;
      case CharacterClass.MAGE:
        attributes = { strength: 8, dexterity: 12, intelligence: 16, wisdom: 12 };
        hp = 18;
        mana = 40;
        equipment = { weapon: 'Cajado de Carvalho', armor: 'Túnica de Aprendiz', accessory: 'Anel de Mana Menor' };
        break;
      case CharacterClass.ROGUE:
        attributes = { strength: 10, dexterity: 16, intelligence: 12, wisdom: 10 };
        hp = 25;
        mana = 20;
        equipment = { weapon: 'Adagas Gêmeas', armor: 'Couro Escuro', accessory: 'Moeda da Sorte' };
        break;
      case CharacterClass.CLERIC:
        attributes = { strength: 12, dexterity: 10, intelligence: 10, wisdom: 16 };
        hp = 28;
        mana = 30;
        equipment = { weapon: 'Maça de Ferro', armor: 'Escudo de Madeira', accessory: 'Símbolo Sagrado' };
        break;
    }

    const newChar: Character = {
      name: formData.name,
      race: formData.race,
      gender: formData.gender || 'Desconhecido',
      appearance: formData.appearance || `Um ${formData.race} vestindo ${equipment.armor}.`,
      backstory: formData.backstory || 'Um aventureiro em busca de destino.',
      portraitUrl: previewImage || undefined,
      class: selectedClass,
      level: 1,
      hp,
      maxHp: hp,
      mana,
      maxMana: mana,
      xp: 0,
      inventory: ['Cantil', 'Rações de Viagem (3 dias)', 'Tocha'],
      equipment,
      skills: [],
      attributes
    };

    onCreate(newChar);
  };

  const isFormValid = formData.name.length > 0 && formData.race.length > 0;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 bg-[url('https://images.unsplash.com/photo-1519074069444-1ba4fff66d16?q=80&w=2574&auto=format&fit=crop')] bg-cover bg-center">
      <div className="absolute inset-0 bg-slate-900/95 backdrop-blur-sm"></div>
      
      <div className="relative z-10 w-full max-w-6xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-8 h-[90vh]">
        
        {/* Left Column: Form Inputs */}
        <div className="lg:col-span-7 flex flex-col gap-6 overflow-y-auto pr-4 custom-scroll">
            <div className="bg-slate-900/80 p-6 rounded-xl border border-amber-900/50 shadow-lg">
                <h1 className="text-4xl text-amber-500 font-cinzel font-bold mb-2">Criar Lenda</h1>
                <p className="text-slate-400 text-sm mb-6">Defina a essência do seu avatar no multiverso.</p>

                <div className="space-y-4">
                    <div>
                        <label className="block text-amber-500/80 text-xs uppercase tracking-wider font-bold mb-1">Nome</label>
                        <input type="text" value={formData.name} onChange={(e) => handleChange('name', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-slate-100 focus:border-amber-500 focus:outline-none" placeholder="Ex: Alucard" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-amber-500/80 text-xs uppercase tracking-wider font-bold mb-1">Raça</label>
                            <input type="text" value={formData.race} onChange={(e) => handleChange('race', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-slate-100 focus:border-amber-500 focus:outline-none" placeholder="Ex: Elfo Sombrio" />
                        </div>
                        <div>
                            <label className="block text-amber-500/80 text-xs uppercase tracking-wider font-bold mb-1">Gênero</label>
                            <input type="text" value={formData.gender} onChange={(e) => handleChange('gender', e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded p-3 text-slate-100 focus:border-amber-500 focus:outline-none" placeholder="Ex: Masculino" />
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-slate-900/80 p-6 rounded-xl border border-amber-900/50 shadow-lg flex-1">
                 <label className="block text-amber-500/80 text-xs uppercase tracking-wider font-bold mb-3">Classe</label>
                 <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Object.values(CharacterClass).map((c) => (
                      <button key={c} onClick={() => setSelectedClass(c)} className={`p-3 rounded border text-sm font-bold transition-all flex flex-col items-center gap-1 ${selectedClass === c ? 'bg-amber-700 border-amber-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'}`}>
                        <span className="font-cinzel">{c}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-6 space-y-4">
                     <div>
                        <label className="block text-amber-500/80 text-xs uppercase tracking-wider font-bold mb-1">Aparência Visual</label>
                        <textarea value={formData.appearance} onChange={(e) => handleChange('appearance', e.target.value)} className="w-full h-20 bg-slate-800 border border-slate-700 rounded p-3 text-slate-100 focus:border-amber-500 focus:outline-none resize-none text-sm" placeholder="Descreva como você é fisicamente para gerar o retrato..." />
                     </div>
                     <div>
                        <label className="block text-amber-500/80 text-xs uppercase tracking-wider font-bold mb-1">Background</label>
                        <textarea value={formData.backstory} onChange={(e) => handleChange('backstory', e.target.value)} className="w-full h-20 bg-slate-800 border border-slate-700 rounded p-3 text-slate-100 focus:border-amber-500 focus:outline-none resize-none text-sm" placeholder="Sua história, medos e ambições..." />
                     </div>
                  </div>
            </div>
        </div>

        {/* Right Column: Visual Preview */}
        <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="flex-1 bg-slate-900/80 rounded-xl border-2 border-amber-600/50 shadow-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden group">
                
                {previewImage ? (
                    <img src={previewImage} alt="Preview" className="w-full h-full object-cover rounded-lg shadow-inner" />
                ) : (
                    <div className="text-center p-8 opacity-40">
                        <div className="text-6xl mb-4">👤</div>
                        <p className="font-cinzel text-xl">Retrato Pendente</p>
                        <p className="text-xs">Preencha raça/aparência e clique em gerar.</p>
                    </div>
                )}

                {isGeneratingImg && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-10">
                        <div className="text-amber-500 animate-pulse font-cinzel text-xl">Pintando Retrato...</div>
                    </div>
                )}
            </div>

            <button 
                onClick={handleGeneratePreview}
                disabled={isGeneratingImg || !formData.race}
                className="w-full bg-slate-800 hover:bg-slate-700 text-amber-500 border border-amber-700 py-3 rounded font-cinzel font-bold tracking-wider transition-colors disabled:opacity-50"
            >
                🎨 Gerar / Atualizar Retrato
            </button>

            <button
              onClick={handleCreate}
              disabled={!isFormValid}
              className="w-full bg-gradient-to-r from-amber-700 to-amber-600 hover:from-amber-600 hover:to-amber-500 text-white font-cinzel font-bold text-xl py-4 rounded shadow-lg transform transition hover:-translate-y-1 disabled:opacity-50 disabled:cursor-not-allowed border-t border-amber-400 mt-auto"
            >
              INICIAR JORNADA
            </button>
        </div>

      </div>
    </div>
  );
};

export default CharacterCreator;