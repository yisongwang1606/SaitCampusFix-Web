import { useEffect, useState } from 'react';
import { readDraft, writeDraft } from '../services/storage.js';
export function useDraft(key, initial) {
  const [draft, setValue] = useState(() => readDraft(key, initial));
  const [stored, setStored] = useState(true);
  useEffect(() => { setStored(writeDraft(key, draft)); }, [key, draft]);
  function update(patch) { setValue(old => ({ ...old, ...patch })); }
  return [draft, update, stored];
}
