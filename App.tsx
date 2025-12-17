import React, { useState } from 'react';
import CharacterCreator from './components/CharacterCreator';
import GameInterface from './components/GameInterface';
import { Character, ChatMessage, GameState } from './types';
import { startAdventure, generateSceneImage } from './services/aiService';

function App() {
  const [character, setCharacter] = useState<Character | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [gameState, setGameState] = useState<GameState>({
    locationName: 'Iniciando...',
    isCombat: false,
    lastTurnSummary: '',
    worldContext: '' 
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCharacterCreated = async (char: Character) => {
    setCharacter(char);
    setIsLoading(true);
    setError(null);

    try {
      const intro = await startAdventure(char);
      
      const introMsg: ChatMessage = {
        id: 'intro',
        sender: 'dm',
        content: intro.narrative
      };

      setMessages([introMsg]);
      setGameState({
        locationName: intro.location_update || 'Local Inicial',
        isCombat: intro.is_combat,
        lastTurnSummary: 'A aventura começa.',
        worldContext: intro.world_context_update || 'Início da jornada.'
      });
      
      const updatedChar = { ...char };
      if (intro.inventory_add) updatedChar.inventory.push(...intro.inventory_add);
      if (intro.equipment_update) updatedChar.equipment = { ...updatedChar.equipment, ...intro.equipment_update } as any;
      
      setCharacter(updatedChar);

      // Initial Image Generation
      if (intro.visual_description) {
          generateSceneImage(intro.visual_description).then(imgUrl => {
              if (imgUrl) {
                  setMessages(prev => [...prev, {
                      id: 'intro-img',
                      sender: 'dm',
                      content: '',
                      imageUrl: imgUrl
                  }]);
              }
          });
      }

    } catch (e) {
      console.error(e);
      setError('Falha ao conectar com o Mestre Digital. Verifique sua API Key ou tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const resetGame = () => {
      setCharacter(null);
      setMessages([]);
      setError(null);
  };

  if (!character) {
    return <CharacterCreator onCreate={handleCharacterCreated} />;
  }

  if (isLoading && messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-slate-900 text-amber-500 font-cinzel p-4 text-center">
        <div className="text-4xl mb-4">🔮</div>
        <div className="text-2xl animate-pulse mb-2">Tecendo o destino...</div>
        <p className="text-slate-500 text-sm font-sans max-w-md">Gerando imagens, itens e lendas...</p>
      </div>
    );
  }

  if (error && messages.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-slate-900 text-red-500 font-cinzel p-4 text-center">
            <h2 className="text-2xl mb-4">Erro Crítico</h2>
            <p className="font-sans text-slate-400 mb-6">{error}</p>
            <button onClick={resetGame} className="bg-slate-700 hover:bg-slate-600 text-white px-6 py-2 rounded">
                Voltar ao Menu
            </button>
        </div>
      );
  }

  return (
    <GameInterface
      character={character}
      messages={messages}
      gameState={gameState}
      onUpdateState={(newVal) => setGameState(prev => ({ ...prev, ...newVal }))}
      onUpdateCharacter={setCharacter}
      onAddMessage={(msg) => setMessages(prev => [...prev, msg])}
    />
  );
}

export default App;