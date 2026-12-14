import { useCallback, useEffect, useState } from 'react';

/** Loads data for a screen. Change `key` for different data; call reload() to refresh it. */
export function useLoad(loader, key) {
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    loader().then(
      (data) => { if (active) setState({ key, data, error: null }); },
      (error) => { if (active) setState((old) => ({ key, data: old.key === key ? old.data : null, error })); },
    );
    return () => { active = false; };
    // The key describes everything the loader depends on.
  }, [key, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const current = state.key === key;
  return { data: current ? state.data : null, error: current ? state.error : null, loading: !current, reload };
}
