async function login() {
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  const res = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });

  const data = await res.json();

  if (data.token) {
    // сохраняем токен и роль
    localStorage.setItem("token", data.token);
    localStorage.setItem("role", data.role);

    // переход на главную страницу
    window.location = "main.html";
  } else {
    alert(data.message);
  }
}
