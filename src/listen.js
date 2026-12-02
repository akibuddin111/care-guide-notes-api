require('dns').setServers(['8.8.8.8', '1.1.1.1']);
const env = require('./config/env');
const app = require('./app');

app.listen(env.port, () => {
  console.log(`Server listening on port ${env.port}`);
});
