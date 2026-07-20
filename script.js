const API_KEY = ""; // paste your Groq key here

const chatBox = document.getElementById("chatBox");
const userInput = document.getElementById("userInput");
const sendBtn = document.getElementById("sendBtn");
const newChatBtn = document.getElementById("newChatBtn");
const pinnedList = document.getElementById("pinnedList");
const recentList = document.getElementById("recentList");

// ---- Data layer: all chats live in localStorage ----
let chats = JSON.parse(localStorage.getItem("chats") || "[]");
let currentChatId = localStorage.getItem("currentChatId");

function saveChats() {
    localStorage.setItem("chats", JSON.stringify(chats));
    localStorage.setItem("currentChatId", currentChatId);
}

function createNewChat() {
    const chat = {
        id: Date.now().toString(),
        title: "New chat",
        pinned: false,
        messages: [
            { role: "bot", text: "Hello 👋 How can I help you today?" }
        ]
    };
    chats.unshift(chat);
    currentChatId = chat.id;
    saveChats();
    renderSidebar();
    renderChatBox();
}

function getCurrentChat() {
    return chats.find(c => c.id === currentChatId);
}

function switchChat(id) {
    currentChatId = id;
    saveChats();
    renderSidebar();
    renderChatBox();
}

function togglePin(id, event) {
    event.stopPropagation();
    const chat = chats.find(c => c.id === id);
    chat.pinned = !chat.pinned;
    saveChats();
    renderSidebar();
}

// ---- Rendering ----
function renderSidebar() {
    const pinned = chats.filter(c => c.pinned);
    const recent = chats.filter(c => !c.pinned);

    pinnedList.innerHTML = pinned.length
        ? pinned.map(chatItemHTML).join("")
        : `<div class="empty-note">No pinned chats yet</div>`;

    recentList.innerHTML = recent.length
        ? recent.map(chatItemHTML).join("")
        : `<div class="empty-note">No chats yet</div>`;

    document.querySelectorAll(".chat-item").forEach(el => {
        const id = el.dataset.id;
        el.addEventListener("click", () => switchChat(id));
        el.querySelector(".pin-btn").addEventListener("click", (e) => togglePin(id, e));
    });
}

function chatItemHTML(chat) {
    const activeClass = chat.id === currentChatId ? "active" : "";
    const pinnedClass = chat.pinned ? "pinned" : "";
    const pinLabel = chat.pinned ? "📌" : "📍";
    return `
        <div class="chat-item ${activeClass}" data-id="${chat.id}">
            <span class="title">${escapeHTML(chat.title)}</span>
            <button class="pin-btn ${pinnedClass}" title="Pin/unpin">${pinLabel}</button>
        </div>
    `;
}

function renderChatBox() {
    const chat = getCurrentChat();
    chatBox.innerHTML = "";
    chat.messages.forEach(msg => {
        const el = document.createElement("div");
        el.classList.add("message", msg.role);
        el.textContent = msg.text;
        chatBox.appendChild(el);
    });
    chatBox.scrollTop = chatBox.scrollHeight;
}

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

// ---- Init ----
if (chats.length === 0) {
    createNewChat();
} else {
    if (!getCurrentChat()) currentChatId = chats[0].id;
    renderSidebar();
    renderChatBox();
}

newChatBtn.addEventListener("click", createNewChat);
sendBtn.addEventListener("click", sendMessage);
userInput.addEventListener("keypress", function(event) {
    if (event.key === "Enter") sendMessage();
});

// ---- Messaging ----
async function sendMessage() {
    const message = userInput.value.trim();
    if (message === "") return;

    const chat = getCurrentChat();

    chat.messages.push({ role: "user", text: message });

    // Auto-title the chat from the first user message
    if (chat.title === "New chat") {
        chat.title = message.length > 28 ? message.slice(0, 28) + "…" : message;
    }

    userInput.value = "";
    renderChatBox();
    renderSidebar();

    chat.messages.push({ role: "bot", text: "Thinking..." });
    renderChatBox();

    try {
        const botReply = await getAIResponse(message);
        chat.messages[chat.messages.length - 1].text = botReply;
    } catch (error) {
        console.error(error);
        chat.messages[chat.messages.length - 1].text = "Sorry, something went wrong.";
    }

    saveChats();
    renderChatBox();
}

async function getAIResponse(message) {
    const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${API_KEY}`
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [{ role: "user", content: message }]
            })
        }
    );

    if (!response.ok) {
        const errorText = await response.text();
        console.error("API error details:", errorText);
        throw new Error("API request failed");
    }

    const data = await response.json();
    return data.choices[0].message.content;
}