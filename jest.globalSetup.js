// Runs before the workers start, so every test sees Sofia's offsets and its DST changes in any shell.
module.exports = () => {
  process.env.TZ = 'Europe/Sofia';
};
