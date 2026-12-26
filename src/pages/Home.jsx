import { useCallback, useState } from 'react';
import DustPortrait from '../components/DustPortrait.jsx';
import TypewriterName from '../components/TypewriterName.jsx';
import VinylPlayer from '../components/VinylPlayer.jsx';

export default function Home() {
  const [portraitComplete, setPortraitComplete] = useState(false);
  const [showVinyl, setShowVinyl] = useState(false);
  
  const handlePortraitComplete = useCallback(() => setPortraitComplete(true), []);
  const handleMorphComplete = useCallback(() => setShowVinyl(true), []);

  return (
    <div className="home-container">
      <DustPortrait onComplete={handlePortraitComplete} />
      <TypewriterName active={portraitComplete} onMorphComplete={handleMorphComplete} />
      {showVinyl && <VinylPlayer />}
    </div>
  );
}
