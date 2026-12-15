import './config/env.js';
import app from './app.js';

const PORT = Number(process.env.PORT || 5000);

app.listen(PORT, () => {
  console.log(`CraftSlot API running on http://localhost:${PORT}`);
});
