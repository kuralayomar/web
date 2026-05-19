const gemini_keys = ["YOUR_GEMINI_KEY_1", "YOUR_GEMINI_KEY_2"];
const openrouter_key = "YOUR_OPENROUTER_KEY";

async function testKeys() {
    console.log("Testing Gemini keys...");
    for (const key of gemini_keys) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`;
        try {
            const resp = await fetch(url, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({contents:[{parts:[{text:"Say hello"}]}]})
            });
            console.log(`Key ${key.substring(0,10)}... : ${resp.status}`);
        } catch(e) {
            console.log(`Key ${key.substring(0,10)}... : ${e.message}`);
        }
    }

    console.log("\nTesting OpenRouter...");
    try {
        const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${openrouter_key}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "meta-llama/llama-3.2-11b-vision-instruct:free",
                messages: [{role: "user", content: "Say hello"}]
            })
        });
        console.log(`OpenRouter: ${resp.status}`);
    } catch(e) {
        console.log(`OpenRouter: ${e.message}`);
    }
}
testKeys();
