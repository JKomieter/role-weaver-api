import app from './app';
import envConfig from './config/envConfig';

const hostname = "0.0.0.0";
const port = 3000;

app.listen(port, hostname, () => {
    console.log(`Server running on port ${port}`);
});