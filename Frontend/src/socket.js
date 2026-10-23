import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_BASE_URL;

export const socket = io(SOCKET_URL, {
  withCredentials: true,
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});
