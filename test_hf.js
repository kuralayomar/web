const hf_key = "YOUR_HUGGINGFACE_KEY";

async function testHF() {
    console.log("Testing HuggingFace with /v1/chat/completions...");
    try {
        const resp = await fetch("https://api-inference.huggingface.co/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${hf_key}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "Qwen/Qwen2-VL-7B-Instruct",
                messages: [{
                    role: "user",
                    content: [
                        { type: "text", text: "Say hello" }
                    ]
                }],
                max_tokens: 10
            })
        });
        console.log(`HuggingFace Status: ${resp.status}`);
        const data = await resp.text();
        console.log(data);
    } catch(e) {
        console.log(`HuggingFace Error: ${e.message}`);
    }
}
testHF();
