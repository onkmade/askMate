module.exports = {
  apps: [{
    name: 'askmate',
    script: 'src/index.js',
    cwd: __dirname,
    autorestart: true,
    max_memory_restart: '300M',
    env: { NODE_ENV: 'production' },
  }],
};
