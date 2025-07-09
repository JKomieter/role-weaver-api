import { getPinconeContext } from "./services/threadServices";

(async() => {
    console.log("Starting Pinecone context retrieval...");
    const characterId = "3e5ca551-ba28-48a6-99d1-23bf87db5f8e";
    const content = "How should I approach this new deal with the client?";

    const results = await getPinconeContext({
        characterId,
        content,
    })
    console.log("Pinecone context results:", results);
})()