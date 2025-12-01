document.addEventListener("DOMContentLoaded", () => {
  const role = localStorage.getItem("role");

  // выводим роль
  document.getElementById("role").innerText = "Вы вошли как: " + role;

  // если админ → показать панель создания товаров
  if (role === "admin") {
    document.getElementById("admin-panel").style.display = "block";
  }

  // загружаем товары
  loadProducts();
});

function logout() {
  localStorage.clear();
  window.location = "login.html";
}

async function loadProducts() {
  const res = await fetch("/api/products");
  const products = await res.json();

  const div = document.getElementById("products");
  div.innerHTML = "";

  products.forEach(p => {
    div.innerHTML += `
      <div style="margin-bottom:20px;">
        <img src="${p.image_url}" width="120"><br>
        <b>${p.title}</b><br>
        ${p.description}<br>
        Цена: ${p.price}₸<br>
        Рейтинг: ${p.rating}<br>
        <button onclick="addToCart(${p.id})">В корзину</button>
        <hr>
      </div>
    `;
  });
}

async function createProduct() {
  const fd = new FormData();
  fd.append("title", document.getElementById("title").value);
  fd.append("description", document.getElementById("desc").value);
  fd.append("price", document.getElementById("price").value);
  fd.append("rating", document.getElementById("rating").value);
  fd.append("image", document.getElementById("image").files[0]);

  const res = await fetch("/api/products", {
    method: "POST",
    headers: { Authorization: "Bearer " + localStorage.getItem("token") },
    body: fd
  });

  const data = await res.json();
  alert("Товар создан!");

  loadProducts();
}

async function addToCart(id) {
  const res = await fetch("/api/cart/" + id, {
    method: "POST",
    headers: { Authorization: "Bearer " + localStorage.getItem("token") }
  });

  const data = await res.json();
  alert(data.message);
}
