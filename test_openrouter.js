const openrouter_key = "YOUR_OPENROUTER_KEY";

async function testOpenRouter() {
    try {
        const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${openrouter_key}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "nvidia/nemotron-nano-12b-v2-vl:free",
                messages: [{
                    role: "user",
                    content: [
                        { type: "text", text: "Say hello" }
                    ]
                }]
            })
        });
        console.log(`OpenRouter Status: ${resp.status}`);
        const data = await resp.text();
        console.log(data);
    } catch(e) {
        console.log(`OpenRouter Error: ${e.message}`);
    }
}
testOpenRouter();
