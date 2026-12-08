import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://127.0.0.1:3001',
        ws: true,
        configure: (proxy) => {
          proxy.on('proxyReqWs', (proxyReq, _req, socket) => {
            let clientClosed = false;
            const markClosed = () => {
              clientClosed = true;
            };
            socket.once('close', markClosed);
            socket.once('error', markClosed);

            proxyReq.once('close', () => {
              socket.removeListener('close', markClosed);
              socket.removeListener('error', markClosed);
            });

            proxyReq.once('upgrade', (_proxyRes, proxySocket) => {
              if (clientClosed || socket.destroyed) {
                if (!proxySocket.destroyed) {
                  proxySocket.destroy();
                }
                return;
              }

              const destroyUpstream = () => {
                if (!proxySocket.destroyed) {
                  proxySocket.destroy();
                }
              };
              socket.once('close', destroyUpstream);
              socket.once('error', destroyUpstream);
              proxySocket.once('close', () => {
                socket.removeListener('close', destroyUpstream);
                socket.removeListener('error', destroyUpstream);
              });
            });
          });
        },
      },
    },
  },
});
