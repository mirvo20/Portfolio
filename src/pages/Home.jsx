import { useCallback, useState } from 'react';
import DustPortrait from '../components/DustPortrait.jsx';
import TypewriterName from '../components/TypewriterName.jsx';
import VinylPlayer from '../components/VinylPlayer.jsx';

export default function Home() {
  const [portraitComplete, setPortraitComplete] = useState(false);
  const handlePortraitComplete = useCallback(() => setPortraitComplete(true), []);

  return (
    <>
      <TypewriterName active={portraitComplete} />
      <DustPortrait onComplete={handlePortraitComplete} />
      <VinylPlayer />
    </>
  );
}
