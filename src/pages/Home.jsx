import { useCallback, useState } from 'react';
import DustPortrait from '../components/DustPortrait.jsx';
import TypewriterName from '../components/TypewriterName.jsx';

export default function Home() {
  const [portraitComplete, setPortraitComplete] = useState(false);
  const handlePortraitComplete = useCallback(() => setPortraitComplete(true), []);

  return (
    <div className="home-container">
      <DustPortrait onComplete={handlePortraitComplete} />
      <TypewriterName active={portraitComplete} />
    </div>
  );
}
