const host = document.getElementById("studio-host");
if (host) {
  host.textContent = window.location.host;
}

const project = document.getElementById("studio-project");
if (project) {
  fetch("/api/project")
    .then((response) => {
      if (!response.ok) {
        throw new Error(String(response.status));
      }
      return response.json();
    })
    .then((payload) => {
      if (payload && typeof payload.name === "string") {
        project.textContent = payload.name;
      }
    })
    .catch(() => {
      project.textContent = "";
    });
}
