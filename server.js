const app = require("./src/app");

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`[Server] Middleware running on port ${PORT}`);
    console.log(`[Server] Voice webhook:     POST /voice/incoming`);
    console.log(`[Server] Gather webhook:    POST /voice/gather`);
    console.log(`[Server] Salesforce cases:  GET  /salesforce/case?phone=<number>`);
    console.log(`[Server] Health check:      GET  /health`);
});
