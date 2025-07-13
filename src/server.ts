import app from './app';

const hostname = "0.0.0.0";
const port = 8080;

app.listen(port, hostname, () => {
    console.log(`Server running on port ${port}`);
});