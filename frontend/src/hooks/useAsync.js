import { useCallback, useEffect, useRef, useState } from 'react';

// Runs an async function (like an API call) when the component mounts and gives back:
//   data     - the result (starts as `initialData`)
//   setData  - lets the page change the data locally (e.g. mark a booking as cancelled)
//   loading  - true while waiting
//   error    - the error if it failed, otherwise null
//   reload   - call it to try again
export function useAsync(asyncFn, initialData = null) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const latestRequest = useRef(0);

  const run = useCallback(async () => {
    const id = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await asyncFn();
      if (id === latestRequest.current) setData(result);
    } catch (err) {
      if (id === latestRequest.current) setError(err);
    } finally {
      if (id === latestRequest.current) setLoading(false);
    }
  }, [asyncFn]);

  useEffect(() => {
    run();
    return () => { latestRequest.current++; };
  }, [run]);

  return { data, setData, loading, error, reload: run };
}
