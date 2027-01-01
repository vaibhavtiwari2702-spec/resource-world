/* ==========================================================================
   Resource World — Catalog Rendering, Search & User Resource Management
   Pure vanilla JS with LocalStorage persistence. Motion-free by design.
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "resource_hub_user_resources_v1";
  const NEW_DEPT = "__new_dept__";

  /* Owner credentials for the Add Resource gate (client-side only). */
  const ACCESS_USERNAME = "resource";
  const ACCESS_PASSWORD = "hub";
  const builtInDepartments = Array.isArray(window.HUB_DEPARTMENTS) ? window.HUB_DEPARTMENTS : [];
  const builtInResources = Array.isArray(window.HUB_BUILTIN_RESOURCES)
    ? window.HUB_BUILTIN_RESOURCES.map((r, i) => ({ ...r, id: `builtin-${i}`, isBuiltIn: true }))
    : [];

  const state = {
    resources: loadResources(),
    activeDepartment: null,
    editingId: null,
    pendingDeleteId: null,
    lastFocused: null,
    pendingLoginAction: null,
    adminUnlocked: false
  };

  const el = {
    grid: document.getElementById("deptGrid"),
    search: document.getElementById("deptSearch"),
    resultCount: document.getElementById("resultCount"),
    emptySearch: document.getElementById("emptySearch"),

    detail: document.getElementById("deptDetail"),
    detailEyebrow: document.getElementById("detailEyebrow"),
    detailTitle: document.getElementById("detailTitle"),
    detailSub: document.getElementById("detailSub"),
    resourceList: document.getElementById("resourceList"),
    closeDetailBtn: document.getElementById("closeDeptDetailBtn"),
    detailAddBtn: document.getElementById("detailAddBtn"),

    openAddBtn: document.getElementById("openAddResourceBtn"),
    inlineAddBtn: document.getElementById("inlineAddResourceBtn"),

    modal: document.getElementById("resourceModal"),
    modalEyebrow: document.getElementById("resourceModalEyebrow"),
    modalTitle: document.getElementById("resourceModalTitle"),
    form: document.getElementById("resourceForm"),
    closeModalBtn: document.getElementById("closeResourceModalBtn"),
    cancelBtn: document.getElementById("cancelResourceBtn"),
    saveBtn: document.getElementById("saveResourceBtn"),
    titleInput: document.getElementById("resourceTitleInput"),
    deptSelect: document.getElementById("resourceDeptSelect"),
    customDeptWrap: document.getElementById("customDeptWrap"),
    customDeptInput: document.getElementById("customDeptInput"),
    tagsInput: document.getElementById("resourceTagsInput"),
    urlInput: document.getElementById("resourceUrlInput"),
    notesInput: document.getElementById("resourceNotesInput"),
    titleError: document.getElementById("titleError"),
    deptError: document.getElementById("deptError"),
    urlError: document.getElementById("urlError"),

    loginModal: document.getElementById("loginModal"),
    loginForm: document.getElementById("loginForm"),
    closeLoginModalBtn: document.getElementById("closeLoginModalBtn"),
    cancelLoginBtn: document.getElementById("cancelLoginBtn"),
    loginUsernameInput: document.getElementById("loginUsernameInput"),
    loginPasswordInput: document.getElementById("loginPasswordInput"),
    loginShowPassword: document.getElementById("loginShowPassword"),
    loginError: document.getElementById("loginError"),

    confirmModal: document.getElementById("confirmModal"),
    confirmMessage: document.getElementById("confirmMessage"),
    cancelDeleteBtn: document.getElementById("cancelDeleteBtn"),
    confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),

    toastRegion: document.getElementById("toastRegion"),

    clockDay: document.getElementById("clockDay"),
    clockDate: document.getElementById("clockDate"),
    clockTime: document.getElementById("clockTime")
  };

  /* --------------------------------------------------------------------------
     Utilities & Storage
     -------------------------------------------------------------------------- */
  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === "string") node.textContent = text;
    return node;
  }

  function createIcon(symbolId, className) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", className || "");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(ns, "use");
    use.setAttribute("href", "#" + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function sanitizeHttpUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
      return "";
    } catch (_err) {
      return "";
    }
  }

  function splitTags(raw) {
    return (raw || "").split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  }

  function loadResources() {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (!stored) return [];
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item) =>
          item &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.department === "string" &&
          typeof item.url === "string"
      );
    } catch (_err) {
      return [];
    }
  }

  function saveResources() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.resources));
    } catch (_err) {
      showToast("Could not save to browser storage.", false);
    }
  }

  function showToast(message, isSuccess) {
    const toast = createEl("div", "toast", message);
    el.toastRegion.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3600);
  }

  function getDepartments() {
    const allResources = [...builtInResources, ...state.resources];
    const builtIn = builtInDepartments.map((d) => ({ ...d, isCustom: false }));
    const customNames = [...new Set(allResources.map((r) => r.department))]
      .filter((name) => !builtIn.some((d) => d.title === name))
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

    customNames.forEach((name) => {
      const items = allResources.filter((r) => r.department === name);
      const subjects = [...new Set(items.flatMap((r) => splitTags(r.tags)))].join(", ");
      builtIn.push({
        code: String(builtIn.length + 1).padStart(2, "0"),
        title: name,
        tagline: "Your personal shelf of notes, links, and references.",
        subjects,
        icon: "book",
        isCustom: true
      });
    });
    return builtIn;
  }

  function resourcesFor(departmentName) {
    return [...builtInResources, ...state.resources].filter(
      (r) => r.department === departmentName
    );
  }

  /* --------------------------------------------------------------------------
     Card & Detail Rendering
     -------------------------------------------------------------------------- */
  function buildCard(dept) {
    const card = createEl("button", "dept-card box3d");
    card.type = "button";
    card.dataset.department = dept.title;

    const top = createEl("div", "dept-card-top");
    top.appendChild(createEl("span", "dept-code", dept.code));
    top.appendChild(createIcon("i-" + (dept.icon || "book"), "dept-icon"));
    card.appendChild(top);

    card.appendChild(createEl("h3", "dept-title", dept.title));
    card.appendChild(createEl("p", "dept-tagline", dept.tagline));

    const saved = resourcesFor(dept.title).length;
    if (saved > 0) {
      card.appendChild(
        createEl("span", "dept-count", `${saved} ${saved === 1 ? "resource" : "resources"}`)
      );
    }

    if (dept.subjects) {
      card.appendChild(createEl("p", "dept-subjects", dept.subjects));
    }

    const link = createEl("span", "dept-link");
    link.appendChild(document.createTextNode("View resources"));
    link.appendChild(createIcon("i-arrow"));
    card.appendChild(link);

    card.addEventListener("click", () => openDetail(dept.title));
    return card;
  }

  function buildResourceRow(item) {
    const row = createEl("div", "resource-item");
    const main = createEl("div", "resource-item-main");

    main.appendChild(createEl("p", "resource-item-title", item.title));
    if (item.meta) {
      main.appendChild(createEl("p", "resource-item-meta", item.meta));
    }
    if (item.notes) {
      main.appendChild(createEl("p", "resource-item-notes", item.notes));
    }
    row.appendChild(main);

    const actions = createEl("div", "resource-item-actions");
    const open = createEl("a", "resource-open");
    open.href = item.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.appendChild(document.createTextNode("Open resource"));
    open.appendChild(createIcon("i-arrow"));
    actions.appendChild(open);

    if (!item.isBuiltIn) {
      const edit = createEl("button", "icon-action", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => requireAdmin(() => openResourceModal(item)));

      const del = createEl("button", "icon-action is-danger", "Delete");
      del.type = "button";
      del.addEventListener("click", () => requireAdmin(() => promptDelete(item)));

      actions.appendChild(edit);
      actions.appendChild(del);
    }

    row.appendChild(actions);
    return row;
  }

  function renderDetail() {
    const dept = getDepartments().find((d) => d.title === state.activeDepartment);
    if (!dept) {
      state.activeDepartment = null;
      el.detail.hidden = true;
      return;
    }

    el.detail.hidden = false;
    el.detailEyebrow.textContent = dept.isCustom ? "Your Collection" : "Department Archive";
    el.detailTitle.textContent = dept.title;
    el.detailSub.textContent = dept.tagline;
    el.resourceList.textContent = "";

    const items = resourcesFor(dept.title);
    items.forEach((item) => {
      const tags = splitTags(item.tags).join(" · ");
      el.resourceList.appendChild(
        buildResourceRow({
          id: item.id,
          isBuiltIn: item.isBuiltIn,
          title: item.title,
          department: item.department,
          tags: item.tags || "",
          meta: tags || "Personal resource",
          notes: item.notes || "",
          url: item.url
        })
      );
    });

    if (items.length === 0) {
      el.resourceList.appendChild(
        createEl("p", "resource-empty", "No resources here yet. Add your first link below.")
      );
    }
  }

  function openDetail(departmentName) {
    state.activeDepartment = departmentName;
    renderDetail();
    window.requestAnimationFrame(() => {
      el.detail.scrollIntoView({ block: "nearest" });
    });
  }

  function closeDetail() {
    state.activeDepartment = null;
    el.detail.hidden = true;
  }

  function render() {
    const tokens = (el.search.value || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    const departments = getDepartments();
    const visible = departments.filter((dept) => {
      if (!tokens.length) return true;
      const savedText = resourcesFor(dept.title)
        .map((r) => `${r.title} ${r.tags || ""} ${r.notes || ""}`)
        .join(" ");
      const haystack = `${dept.title} ${dept.tagline} ${dept.subjects || ""} ${savedText}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });

    el.grid.textContent = "";
    const fragment = document.createDocumentFragment();
    visible.forEach((dept) => fragment.appendChild(buildCard(dept)));
    el.grid.appendChild(fragment);

    el.resultCount.textContent =
      visible.length === 1 ? "1 department" : `${visible.length} departments`;
    el.emptySearch.hidden = visible.length !== 0;

    if (state.activeDepartment) renderDetail();
  }

  /* --------------------------------------------------------------------------
     Owner Sign-in Gate
     -------------------------------------------------------------------------- */
  function resetLoginForm() {
    el.loginForm.reset();
    el.loginError.textContent = "";
    el.loginUsernameInput.classList.remove("is-invalid");
    el.loginPasswordInput.classList.remove("is-invalid");
    el.loginPasswordInput.type = "password";
  }

  function openLoginGate(onSuccess) {
    state.pendingLoginAction = typeof onSuccess === "function" ? onSuccess : null;
    state.lastFocused = document.activeElement;
    resetLoginForm();
    el.loginModal.hidden = false;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => el.loginUsernameInput.focus(), 20);
  }

  function closeLoginModal() {
    el.loginModal.hidden = true;
    resetLoginForm();
    state.pendingLoginAction = null;
    document.body.style.overflow = "";
    if (state.lastFocused && typeof state.lastFocused.focus === "function") {
      state.lastFocused.focus();
    }
  }

  function handleLoginSubmit(event) {
    event.preventDefault();
    const username = el.loginUsernameInput.value.trim();
    const password = el.loginPasswordInput.value;

    if (!username || !password) {
      el.loginError.textContent = "Please enter your username and password.";
      el.loginUsernameInput.classList.toggle("is-invalid", !username);
      el.loginPasswordInput.classList.toggle("is-invalid", !password);
      (username ? el.loginPasswordInput : el.loginUsernameInput).focus();
      return;
    }

    if (username !== ACCESS_USERNAME || password !== ACCESS_PASSWORD) {
      el.loginError.textContent = "Incorrect username or password. Please try again.";
      el.loginUsernameInput.classList.add("is-invalid");
      el.loginPasswordInput.classList.add("is-invalid");
      el.loginPasswordInput.value = "";
      el.loginPasswordInput.focus();
      return;
    }

    const nextAction = state.pendingLoginAction;
    const restoreFocus = state.lastFocused;
    state.pendingLoginAction = null;
    state.adminUnlocked = true;
    el.loginModal.hidden = true;
    resetLoginForm();
    if (restoreFocus && typeof restoreFocus.focus === "function") restoreFocus.focus();
    if (nextAction) nextAction();
  }

  function requestAddResource(preferredDept) {
    openLoginGate(() => openResourceModal(null, preferredDept));
  }

  function requireAdmin(action) {
    if (state.adminUnlocked) {
      action();
      return;
    }
    openLoginGate(action);
  }

  /* --------------------------------------------------------------------------
     Add / Edit Resource Modal
     -------------------------------------------------------------------------- */
  function clearErrors() {
    [el.titleError, el.deptError, el.urlError].forEach((n) => (n.textContent = ""));
    [el.titleInput, el.deptSelect, el.customDeptInput, el.urlInput].forEach((n) =>
      n.classList.remove("is-invalid")
    );
  }

  function toggleCustomDept() {
    const isCustom = el.deptSelect.value === NEW_DEPT;
    el.customDeptWrap.hidden = !isCustom;
    if (!isCustom) el.customDeptInput.value = "";
  }

  function populateDeptSelect(preferred) {
    const departments = getDepartments();
    el.deptSelect.textContent = "";

    const placeholder = createEl("option", "", "Select a department…");
    placeholder.value = "";
    el.deptSelect.appendChild(placeholder);

    departments.forEach((dept) => {
      const opt = createEl("option", "", dept.title);
      opt.value = dept.title;
      el.deptSelect.appendChild(opt);
    });

    const newOpt = createEl("option", "", "+ Add a new department…");
    newOpt.value = NEW_DEPT;
    el.deptSelect.appendChild(newOpt);

    el.deptSelect.value = preferred && departments.some((d) => d.title === preferred) ? preferred : "";
    toggleCustomDept();
  }

  function openResourceModal(resource, preferredDept) {
    state.editingId = resource ? resource.id : null;
    state.lastFocused = document.activeElement;
    el.form.reset();
    clearErrors();

    const isEdit = Boolean(resource);
    el.modalEyebrow.textContent = isEdit ? "Update Entry" : "Your Contribution";
    el.modalTitle.textContent = isEdit ? "Edit Resource" : "Add a Resource";
    el.saveBtn.textContent = isEdit ? "Save Changes" : "Save Resource";

    populateDeptSelect(isEdit ? resource.department || state.activeDepartment : preferredDept || state.activeDepartment);
    if (isEdit) {
      el.titleInput.value = resource.title || "";
      el.tagsInput.value = resource.tags || "";
      el.urlInput.value = resource.url || "";
      el.notesInput.value = resource.notes || "";
    }

    el.modal.hidden = false;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => el.titleInput.focus(), 20);
  }

  function closeResourceModal() {
    el.modal.hidden = true;
    document.body.style.overflow = "";
    state.editingId = null;
    if (state.lastFocused && typeof state.lastFocused.focus === "function") {
      state.lastFocused.focus();
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    clearErrors();

    const wasEdit = Boolean(state.editingId);
    const title = el.titleInput.value.trim();
    const deptChoice = el.deptSelect.value;
    const customDept = el.customDeptInput.value.trim();
    const tags = el.tagsInput.value.trim();
    const notes = el.notesInput.value.trim();
    const rawUrl = el.urlInput.value.trim();
    const url = sanitizeHttpUrl(rawUrl);

    let valid = true;
    function markInvalid(input, errorNode, message) {
      input.classList.add("is-invalid");
      errorNode.textContent = message;
      valid = false;
    }

    if (!title) markInvalid(el.titleInput, el.titleError, "Please enter a resource title.");
    if (!deptChoice) {
      markInvalid(el.deptSelect, el.deptError, "Please choose a department.");
    } else if (deptChoice === NEW_DEPT && !customDept) {
      markInvalid(el.customDeptInput, el.deptError, "Please name the new department.");
    }
    if (rawUrl && !url) {
      markInvalid(el.urlInput, el.urlError, "Enter a valid http:// or https:// link.");
    } else if (!rawUrl) {
      markInvalid(el.urlInput, el.urlError, "Please paste the resource link.");
    }
    if (!valid) return;

    const requestedDept = deptChoice === NEW_DEPT ? customDept : deptChoice;
    const matchedDept =
      getDepartments().find((d) => d.title.toLowerCase() === requestedDept.toLowerCase())?.title ||
      requestedDept;

    let saved = null;
    if (state.editingId) {
      const idx = state.resources.findIndex((r) => r.id === state.editingId);
      if (idx !== -1) {
        saved = {
          ...state.resources[idx],
          title,
          department: matchedDept,
          tags,
          url,
          notes,
          updatedAt: new Date().toISOString()
        };
        state.resources[idx] = saved;
      }
    }

    if (!saved) {
      saved = {
        id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        department: matchedDept,
        tags,
        url,
        notes,
        addedAt: new Date().toISOString()
      };
      state.resources.push(saved);
    }

    saveResources();
    closeResourceModal();
    el.search.value = "";
    state.activeDepartment = matchedDept;
    render();
    openDetail(matchedDept);
    showToast(wasEdit ? "Resource updated." : `Added "${saved.title}" to ${matchedDept}.`, true);
  }

  /* --------------------------------------------------------------------------
     Delete Confirmation
     -------------------------------------------------------------------------- */
  function promptDelete(resource) {
    state.pendingDeleteId = resource.id;
    el.confirmMessage.textContent = `"${resource.title}" will be removed from your saved resources.`;
    el.confirmModal.hidden = false;
    el.cancelDeleteBtn.focus();
  }

  function closeDeleteModal() {
    el.confirmModal.hidden = true;
    state.pendingDeleteId = null;
  }

  function confirmDelete() {
    const id = state.pendingDeleteId;
    if (!id) return;
    closeDeleteModal();
    const idx = state.resources.findIndex((r) => r.id === id);
    if (idx === -1) return;
    state.resources.splice(idx, 1);
    saveResources();
    render();
    showToast("Resource deleted.", true);
  }

  /* --------------------------------------------------------------------------
     Event Wiring
     -------------------------------------------------------------------------- */
  el.search.addEventListener("input", render);
  el.openAddBtn.addEventListener("click", () => requestAddResource());
  el.inlineAddBtn.addEventListener("click", () => requestAddResource());
  el.detailAddBtn.addEventListener("click", () => requestAddResource(state.activeDepartment));
  el.closeDetailBtn.addEventListener("click", closeDetail);

  el.loginForm.addEventListener("submit", handleLoginSubmit);
  el.closeLoginModalBtn.addEventListener("click", closeLoginModal);
  el.cancelLoginBtn.addEventListener("click", closeLoginModal);
  el.loginModal.addEventListener("click", (e) => {
    if (e.target === el.loginModal) closeLoginModal();
  });
  el.loginShowPassword.addEventListener("change", () => {
    el.loginPasswordInput.type = el.loginShowPassword.checked ? "text" : "password";
    el.loginPasswordInput.focus();
  });

  el.deptSelect.addEventListener("change", toggleCustomDept);
  el.form.addEventListener("submit", handleFormSubmit);
  el.closeModalBtn.addEventListener("click", closeResourceModal);
  el.cancelBtn.addEventListener("click", closeResourceModal);
  el.modal.addEventListener("click", (e) => {
    if (e.target === el.modal) closeResourceModal();
  });

  el.cancelDeleteBtn.addEventListener("click", closeDeleteModal);
  el.confirmDeleteBtn.addEventListener("click", confirmDelete);
  el.confirmModal.addEventListener("click", (e) => {
    if (e.target === el.confirmModal) closeDeleteModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!el.confirmModal.hidden) closeDeleteModal();
      else if (!el.loginModal.hidden) closeLoginModal();
      else if (!el.modal.hidden) closeResourceModal();
      else if (state.activeDepartment) closeDetail();
      else if (document.activeElement === el.search) {
        el.search.value = "";
        render();
        el.search.blur();
      }
      return;
    }
    if (
      e.key === "/" &&
      el.modal.hidden &&
      el.loginModal.hidden &&
      el.confirmModal.hidden &&
      document.activeElement !== el.search &&
      !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)
    ) {
      e.preventDefault();
      el.search.focus();
    }
  });

  /* --------------------------------------------------------------------------
     Live Clock
     -------------------------------------------------------------------------- */
  function updateClock() {
    const now = new Date();
    el.clockDay.textContent = now.toLocaleDateString(undefined, { weekday: "long" });
    el.clockDate.textContent = now.toLocaleDateString(undefined, { day: "numeric", month: "short" });
    el.clockTime.textContent = now.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit"
    });
  }

  render();
  updateClock();
  window.setInterval(updateClock, 10000);
})();
