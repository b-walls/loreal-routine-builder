/* Get references to DOM elements */
const categoryFilter = document.getElementById("categoryFilter");
const productsContainer = document.getElementById("productsContainer");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const selectedProductsList = document.getElementById("selectedProductsList");

/* Show initial placeholder until user selects a category */
productsContainer.innerHTML = `
  <div class="placeholder-message">
    Select a category to view products
  </div>
`;

let selectedProducts = [];

// Store chat history
let chatHistory = [{role: 'system',
  content: `You are a helpful assistant for L'Oréal. Answer only questions about L'Oréal products, beauty routines, and give personalized recommendations. 
  Do not provide medical advice or comment on other brands. Politely steer unrelated topics back to L'Oréal.`}];

/* Load product data from JSON file */
async function loadProducts() {
  const response = await fetch("products.json");
  const data = await response.json();
  return data.products;
}

/* Create HTML for displaying product cards */
function displayProducts(products) {
  productsContainer.innerHTML = products
    .map(
      (product, idx) => `
    <div class="product-card" data-idx="${idx}">
      <div class="product-info">
        <h3>${product.name || 'Product'}</h3>
        <p>${product.brand || ''}</p>
      </div>
      <img src="${product.image || ''}" alt="${product.name || 'Product'}" class="product-image">
      <button class="info-btn" data-idx="${idx}" title="More info">
        <i class="fa fa-info-circle"></i>
      </button>
    </div>
  `
    )
    .join("");

  // Add click event for info buttons to show modal
  Array.from(productsContainer.getElementsByClassName("info-btn")).forEach(
    (btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = btn.getAttribute("data-idx");
        showProductModal(products[idx]);
      });
    }
  );

  // Add click event for select/deselect
  Array.from(productsContainer.getElementsByClassName("product-card")).forEach(
    (card, idx) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest(".info-btn")) return;
        const product = products[idx];
        const selectedIdx = selectedProducts.findIndex(
          (p) => p.name === product.name && p.brand === product.brand && p.description === product.description
        );
        if (selectedIdx === -1) {
          selectedProducts.push(product);
        } else {
          selectedProducts.splice(selectedIdx, 1);
        }
        saveSelectedProducts();
        renderSelectedProducts();
        updateProductCardBorders(products);
      });
      // Set initial border
      if (!selectedProducts.find(
        (p) => p.name === products[idx].name && p.brand === products[idx].brand && p.description === products[idx].description
      )) {
        card.style.border = "";
      } else {
        card.style.border = "1px solid #e3a535";
      }
    }
  );
}

// Helper to update product card borders after selection changes
function updateProductCardBorders(products) {
  Array.from(productsContainer.getElementsByClassName("product-card")).forEach(
    (card, idx) => {
      if (!selectedProducts.includes(products[idx])) {
        card.style.border = "";
      } else {
        card.style.border = "1px solid #e3a535";
      }
    }
  );
}

// --- LocalStorage helpers ---
const SELECTED_PRODUCTS_KEY = "loreal_selected_products";

// Save selected products to localStorage
function saveSelectedProducts() {
  localStorage.setItem(SELECTED_PRODUCTS_KEY, JSON.stringify(selectedProducts));
}

// Load selected products from localStorage
function loadSelectedProducts() {
  const saved = localStorage.getItem(SELECTED_PRODUCTS_KEY);
  if (saved) {
    try {
      selectedProducts = JSON.parse(saved);
    } catch {
      selectedProducts = [];
    }
  }
}

// Render selected products in the selectedProductsList div (with remove button)
function renderSelectedProducts() {
  if (selectedProducts.length === 0) {
    selectedProductsList.innerHTML = "<p>No products selected.</p>";
  } else {
    selectedProductsList.innerHTML = `
      <button id="clearSelectedProducts" class="clear-selected-btn" title="Clear all">Clear All</button>
      ${selectedProducts
        .map(
          (product, idx) => `
        <div class="selected-product">
          <span>${product.name || 'Product'}</span>
          <button class="remove-selected-btn" data-idx="${idx}" title="Remove">&times;</button>
        </div>
      `
        )
        .join("")}
    `;
    // Remove individual product
    Array.from(selectedProductsList.getElementsByClassName("remove-selected-btn")).forEach(
      (btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const idx = parseInt(btn.getAttribute("data-idx"));
          selectedProducts.splice(idx, 1);
          saveSelectedProducts();
          renderSelectedProducts();
          updateProductCardBorders(
            Array.from(productsContainer.getElementsByClassName("product-card")).map(
              (card, i) => card
            )
          );
        });
      }
    );
    // Clear all products
    const clearBtn = document.getElementById("clearSelectedProducts");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        selectedProducts = [];
        saveSelectedProducts();
        renderSelectedProducts();
        updateProductCardBorders(
          Array.from(productsContainer.getElementsByClassName("product-card")).map(
            (card, i) => card
          )
        );
      });
    }
  }
  saveSelectedProducts();
}

// /* Filter and display products when category changes */
categoryFilter.addEventListener("change", async (e) => {
  const products = await loadProducts();
  const selectedCategory = e.target.value;

  /* filter() creates a new array containing only products 
     where the category matches what the user selected */
  const filteredProducts = products.filter(
    (product) => product.category === selectedCategory
  );

  displayProducts(filteredProducts);
});

/* Chat form submission handler - now sends chat history to the worker */
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const userInput = document.getElementById("userInput").value.trim();
  if (!userInput) return;

  // Add user message to chat history
  chatHistory.push({ role: "user", content: userInput });

  // Show user message in chat window
  chatWindow.innerHTML += `
    <div class='chat-message user'>${userInput}</div>
    <div class='chat-message bot'>Thinking...</div>
  `;

  try {
    const response = await fetch("https://loreal-chatbot.walnutz2004.workers.dev", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: chatHistory })
    });
    const data = await response.json();
    const aiReply = data.choices?.[0]?.message?.content || "No response.";

    // Add assistant reply to chat history
    chatHistory.push({ role: "assistant", content: aiReply });

    // Update chat window (replace last bot message)
    const chatMessages = chatWindow.querySelectorAll('.chat-message.bot');
    if (chatMessages.length) {
      chatMessages[chatMessages.length - 1].innerHTML = window.marked ? marked.parse(aiReply) : aiReply;
    }
  } catch (err) {
    // Show error in chat window
    const chatMessages = chatWindow.querySelectorAll('.chat-message.bot');
    if (chatMessages.length) {
      chatMessages[chatMessages.length - 1].textContent = "Sorry, there was an error getting a response.";
    }
  }

  // Clear input
  document.getElementById("userInput").value = "";
});

// Handle Generate Routine button click
document.getElementById("generateRoutine").addEventListener("click", async () => {
  if (selectedProducts.length === 0) {
    chatWindow.innerHTML = "<div class='chat-message bot'>Please select at least one product to generate a routine.</div>";
    return;
  }

  // Compose a user prompt for the AI
  const userPrompt = `Here are the selected products:\n${selectedProducts.map(
    p => `- ${p.name || "Product"}${p.brand ? " by " + p.brand : ""}: ${p.description || ""}`
  ).join("\n")}\n\nPlease generate a personalized beauty routine using these products. Format your response using markdown.`;

  // Prepare OpenAI-style messages array
  const messages = [
    {
      role: "system",
      content: "You are a helpful beauty advisor. Generate a routine based on the user's selected products. Format your response using markdown."
    },
    {
      role: "user",
      content: userPrompt
    }
  ];

  // Save request for later use
  chatHistory.push({ role: "user", content: userPrompt });

  try {
    chatWindow.innerHTML = "<div class='chat-message bot'>Generating your routine...</div>";
    const response = await fetch("https://loreal-chatbot.walnutz2004.workers.dev", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages })
    });
    const data = await response.json();

    // Extract the assistant's reply
    const aiReply = data.choices?.[0]?.message?.content || "No response.";

    // Save response for later use
    chatHistory.push({ role: "assistant", content: aiReply });

    // Convert markdown to HTML for display
    chatWindow.innerHTML = `
      <div class='chat-message user'>Routine requested for: ${selectedProducts.map(p => p.name || "Product").join(", ")}</div>
      <div class='chat-message bot'>${window.marked ? marked.parse(aiReply) : aiReply}</div>
    `;
  } catch (err) {
    chatWindow.innerHTML = "<div class='chat-message bot'>Sorry, there was an error generating your routine.</div>";
  }
});

// Modal logic
function showProductModal(product) {
  const modal = document.getElementById("productModal");
  document.getElementById("modalImage").src = product.image || "";
  document.getElementById("modalImage").alt = product.name || "Product";
  document.getElementById("modalName").textContent = product.name || "Product";
  document.getElementById("modalBrand").textContent = product.brand || "";
  document.getElementById("modalDescription").textContent = product.description || "";
  modal.style.display = "block";
}

document.addEventListener("DOMContentLoaded", () => {
  loadSelectedProducts();
  renderSelectedProducts();

  const modal = document.getElementById("productModal");
  const closeModal = document.getElementById("closeModal");
  if (closeModal) {
    closeModal.onclick = () => {
      modal.style.display = "none";
    };
  }
  window.onclick = (event) => {
    if (event.target === modal) {
      modal.style.display = "none";
    }
  };
});