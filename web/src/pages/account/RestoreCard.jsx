import { useRef } from 'react';
import { useStore } from '../../store.jsx';
import { restoreFromFile } from './sync.js';

// For the onboarding screen.
export default function RestoreCard() {
  const { toast, refresh } = useStore();
  const file = useRef(null);
  return (
    <div className="card">
      <h3>Already used SkillBridge?</h3>
      <p className="small dim">Restore your profile and evidence from a backup file you downloaded earlier.</p>
      <div className="row">
        <input type="file" ref={file} accept=".json,application/json" aria-label="Choose a backup file" />
        <button className="alt" type="button" onClick={() => restoreFromFile(file.current.files[0], { toast, refresh })}>Restore from backup</button>
      </div>
    </div>
  );
}
