import app from './app';
import envConfig from './config/envConfig';

const port = 3000;

app.listen(port, () => {
    console.log(`Server running on port ${envConfig.port}`);
});