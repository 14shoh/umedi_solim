import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { WS_URL, tokenStorage } from '../api/client';

interface UseQueueSocketOptions {
  /** Pass `display: true` for the public kiosk screen (no login required). */
  display?: boolean;
  onConnect?: () => void;
  onPatientCalled?: (payload: unknown) => void;
  onQueueUpdated?: (payload: unknown) => void;
}

export function useQueueSocket({
  display,
  onConnect,
  onPatientCalled,
  onQueueUpdated,
}: UseQueueSocketOptions) {
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    // The kiosk is always anonymous: an expired or a doctor's token left in this
    // browser would otherwise cut it off from the display room.
    const token = display ? null : tokenStorage.get();
    if (!token && !display) {
      return;
    }

    const socket = io(`${WS_URL}/queue`, {
      auth: token ? { token } : undefined,
      query: !token && display ? { display: 'true' } : undefined,
      transports: ['websocket'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      onConnect?.();
    });
    socket.on('disconnect', () => setConnected(false));
    if (onPatientCalled) {
      socket.on('patient:called', onPatientCalled);
    }
    if (onQueueUpdated) {
      socket.on('queue:updated', onQueueUpdated);
    }

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [display]);

  return { connected, socket: socketRef.current };
}
