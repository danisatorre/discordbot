module.exports = {
  apps: [
    {
      name: 'bot-discord',
      script: 'src/index.js',
      cwd: __dirname,
      exec_mode: 'fork',
      instances: 1, // nunca más de una: duplicaría mensajes y XP
      autorestart: true,
      exp_backoff_restart_delay: 1000, // 1 s, 1,5 s… hasta 15 s
      stop_exit_codes: [78], // error de configuración: reiniciar no lo arregla
      // Sin estos topes, cada descarga de precios deja el proceso cerca de 390 MB; con ellos, unos 210
      node_args: ['--max-old-space-size=160', '--max-semi-space-size=4'],
      max_memory_restart: '300M',
      kill_timeout: 10000, // el bot se da 8 s para apagarse (ver SHUTDOWN_TIMEOUT)
      shutdown_with_message: process.platform === 'win32', // Windows no tiene SIGINT entre procesos
    },
  ],
};
