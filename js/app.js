const form = document.getElementById("employeeForm");

function field(name) {
  return form.elements.namedItem(name);
}

const panel = document.getElementById("panel");
let employees = [];
let departmentList = [];
let current = null;
let lookupVersion = 0;
let writing = false;

function node(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}
function departmentId(d) { return d.departmentId ?? d.deptId ?? d.id; }
function departmentName(id) {
  for (const department of departmentList) {
    if (String(departmentId(department)) === String(id)) {
      return department.departmentName || department.deptName || "Department " + id;
    }
  }
  if (id) return "Department " + id;
  return "—";
}
function designationId(d) { return d.designationId ?? d.id; }
function arrayResult(value) {
  if (!Array.isArray(value)) throw new Error("Expected a list from the API. Check the controller URL in config.js.");
  return value;
}
function employeeDepartment(employee) {
  return employee.departmentName || departmentName(employee.departmentId);
}

function updateOptions(id, values) {
  const select = document.getElementById(id);
  const previous = select.value;
  select.length = 1;
  for (const value of values.sort()) {
    select.add(new Option(value, value));
  }
  if (values.includes(previous)) select.value = previous;
}

function updateOverview() {
  document.getElementById("total").textContent = employees.length;
  document.getElementById("departmentsTotal").textContent = departmentList.length;
  let permanent = 0;
  let contract = 0;
  const departments = [];
  const types = [];

  for (const employee of employees) {
    const type = employee.employeeType || "—";
    const department = employeeDepartment(employee);
    if (type.trim().toLowerCase() === "permanent") permanent++;
    if (type.trim().toLowerCase() === "contract") contract++;
    if (!departments.includes(department)) departments.push(department);
    if (!types.includes(type)) types.push(type);
  }

  document.getElementById("permanent").textContent = permanent;
  document.getElementById("contract").textContent = contract;
  updateOptions("deptFilter", departments);
  updateOptions("typeFilter", types);
}

function showRows() {
  const query = document.getElementById("search").value.toLowerCase().trim();
  const department = document.getElementById("deptFilter").value;
  const type = document.getElementById("typeFilter").value;
  const filtered = Boolean(query || department || type);
  const matches = [];
  for (const employee of employees) {
    const name = (employee.fullName || "").toLowerCase();
    const email = (employee.email || "").toLowerCase();
    if (!name.includes(query) && !email.includes(query)) continue;
    if (department && employeeDepartment(employee) !== department) continue;
    if (type && (employee.employeeType || "—") !== type) continue;
    matches.push(employee);
  }

  document.getElementById("reset").hidden = !filtered;
  document.getElementById("count").textContent = "Showing " + matches.length + " of " + employees.length +
    (employees.length === 1 ? " employee" : " employees");
  document.getElementById("rows").replaceChildren();
  for (const employee of matches) {
    const row = document.createElement("tr");
    const person = document.createElement("td");
    const name = employee.fullName || "Unnamed employee";
    const words = name.trim().split(/\s+/);
    let initials = words[0].charAt(0);
    if (words.length > 1) initials += words[words.length - 1].charAt(0);
    initials = initials.toUpperCase();
    const avatar = node("span", initials);
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    const identity = document.createElement("div");
    identity.className = "identity";
    const contact = document.createElement("div");
    contact.append(node("strong", name), node("small", employee.email));
    identity.append(avatar, contact);
    person.append(identity);
    const view = node("button", "View profile");
    view.setAttribute("aria-label", "View " + name);
    view.onclick = () => openProfile(idOf(employee));
    const actions = document.createElement("td");
    actions.append(view);
    const employment = document.createElement("td");
    const badge = node("span", employee.employeeType || "—");
    badge.className = "type";
    employment.append(badge);
    row.append(person, node("td", employeeDepartment(employee)), employment, actions);
    document.getElementById("rows").append(row);
  }
  document.getElementById("empty").hidden = matches.length !== 0;
  document.getElementById("empty").textContent = filtered ? "No employees match these filters." : "No employees yet. Add your first employee.";
}
async function loadDirectory(success = "") {
  document.getElementById("add").disabled = true;
  document.getElementById("reload").disabled = true;
  document.getElementById("notice").textContent = "Loading directory…";
  try {
    const people = await getEmployees();
    const depts = await getDepartments();
    departmentList = arrayResult(depts);
    employees = arrayResult(people);
    document.getElementById("add").disabled = false;
    updateOverview();
    for (const id of ["search", "deptFilter", "typeFilter"]) document.getElementById(id).disabled = false;
    showRows();
    document.getElementById("notice").textContent = success;
  } catch (error) {
    document.getElementById("notice").textContent = [success, "Could not load the directory.", error.message, "Use Refresh to retry."].filter(Boolean).join(" ");
    for (const id of ["total", "departmentsTotal", "permanent", "contract"]) document.getElementById(id).textContent = "—";
    for (const id of ["search", "deptFilter", "typeFilter"]) document.getElementById(id).disabled = true;
    document.getElementById("reset").hidden = true;
    document.getElementById("count").textContent = "Directory unavailable";
    document.getElementById("rows").replaceChildren(); employees = []; document.getElementById("empty").hidden = true;
  } finally { document.getElementById("reload").disabled = false; }
}
function modal(title) {
  document.getElementById("title").textContent = title;
  document.getElementById("details").hidden = form.hidden = true;
  document.getElementById("feedback").textContent = "";
  if (!panel.open) panel.showModal();
}
async function openProfile(id) {
  modal("Employee profile");
  const version = ++lookupVersion;
  try {
    if (id == null) throw new Error("Missing employee ID.");
    document.getElementById("feedback").textContent = "Loading profile…";
    const employee = await getEmployee(id);
    if (version !== lookupVersion) return;
    if (!employee?.fullName) throw new Error("Employee record unavailable. Refresh the directory.");
    current = employee;
    if (idOf(current) == null) current = { ...employee, employeeId: id };
    let role = employee.designationName;
    if (!role && employee.departmentId && employee.designationId) {
      const roles = arrayResult(await getDesignations(employee.departmentId));
      for (const designation of roles) {
        if (String(designationId(designation)) === String(employee.designationId)) {
          role = designation.designationName;
          break;
        }
      }
    }
    if (version !== lookupVersion) return;
    document.getElementById("title").textContent = employee.fullName;
    const profile = document.getElementById("profile"); profile.replaceChildren();
    const values = {
      "Email": employee.email, "Phone": employee.phone, "Gender": employee.gender,
      "Department": employee.departmentName || departmentName(employee.departmentId),
      "Designation": role || employee.designationId, "Date of joining": employee.dateOfJoining?.slice(0, 10),
      "Employment type": employee.employeeType, "Monthly salary": employee.salary
    };
    for (const [label, value] of Object.entries(values)) profile.append(node("dt", label), node("dd", value === 0 ? "0" : value || "—"));
    document.getElementById("details").hidden = false; document.getElementById("feedback").textContent = "";
  } catch (error) { if (version === lookupVersion) document.getElementById("feedback").textContent = error.message; }
}
async function loadDesignations(selected = "") {
  const version = ++lookupVersion;
  const list = field("designationId");
  list.replaceChildren(new Option("Select designation", ""));
  list.disabled = true; document.getElementById("save").disabled = true;
  document.getElementById("feedback").textContent = "";
  try {
    const id = field("departmentId").value;
    if (id) {
      const roles = arrayResult(await getDesignations(id));
      if (version !== lookupVersion) return;
      for (const role of roles) list.add(new Option(role.designationName, designationId(role)));
      if (selected && !Array.from(list.options).some(o => o.value === String(selected))) {
        list.add(new Option("Designation " + selected, selected));
      }
      list.value = selected || "";
      list.disabled = roles.length === 0 && !selected;
    }
    document.getElementById("save").disabled = false;
  } catch (error) {
    if (version === lookupVersion) document.getElementById("feedback").textContent = error.message + " Re-select the department to retry.";
  }
}
function openForm(employee) {
  current = employee;
  modal(employee ? "Edit employee" : "Add employee");
  form.hidden = false; form.reset();
  const depts = field("departmentId");
  depts.replaceChildren(new Option("Select department", ""));
  for (const d of departmentList) depts.add(new Option(d.departmentName || d.deptName, departmentId(d)));
  if (employee?.departmentId && !Array.from(depts.options).some(o => o.value === String(employee.departmentId)))
    depts.add(new Option(departmentName(employee.departmentId), employee.departmentId));
  if (employee) {
    field("fullName").value = employee.fullName ?? "";
    field("email").value = employee.email ?? "";
    field("phone").value = employee.phone ?? "";
    field("gender").value = employee.gender ?? "";
    field("employeeType").value = employee.employeeType ?? "";
    field("salary").value = employee.salary ?? "";
    field("departmentId").value = employee.departmentId ?? "";
    field("dateOfJoining").value = (employee.dateOfJoining || "").slice(0, 10);
  }
  loadDesignations(employee?.designationId);
  field("fullName").focus();
}
async function submitChange(action, id, values) {
  if (writing) return;
  writing = true;
  const controls = panel.querySelectorAll("button:enabled, input:enabled, select:enabled");
  for (const control of controls) control.disabled = true;
  try {
    let message;
    if (action === "delete") {
      await deleteEmployee(id);
      message = "Employee deleted.";
    } else {
      await saveEmployee(id, values);
      message = "Employee saved.";
    }
    panel.close();
    await loadDirectory(message);
  } catch (error) { document.getElementById("feedback").textContent = error.message; }
  finally {
    for (const control of controls) control.disabled = false;
    writing = false;
  }
}
function numberOrNull(value) {
  if (value === "") return null;
  return Number(value);
}

form.onsubmit = function (event) {
  event.preventDefault();
  if (writing || document.getElementById("save").disabled) return;
  const values = {
    fullName: field("fullName").value.trim(),
    email: field("email").value.trim(),
    phone: field("phone").value.trim(),
    gender: field("gender").value,
    employeeType: field("employeeType").value.trim(),
    salary: numberOrNull(field("salary").value),
    departmentId: numberOrNull(field("departmentId").value),
    designationId: numberOrNull(field("designationId").value),
    dateOfJoining: null
  };
  if (!values.fullName) {
    document.getElementById("feedback").textContent = "Enter a full name.";
    return;
  }
  if (field("dateOfJoining").value) {
    values.dateOfJoining = field("dateOfJoining").value + "T00:00:00";
  }
  const id = current ? idOf(current) : null;
  submitChange("save", id, values);
};
document.getElementById("delete").onclick = () => {
  if (confirm("Delete " + current.fullName + " from the directory?")) {
    const id = idOf(current);
    submitChange("delete", id);
  }
};
document.getElementById("mode").textContent = "Live API";
document.getElementById("add").onclick = () => openForm(null);
document.getElementById("edit").onclick = () => openForm(current);
document.getElementById("close").onclick = () => panel.close();
panel.oncancel = event => { if (writing) event.preventDefault(); };
panel.onclose = () => { lookupVersion++; };
document.getElementById("reload").onclick = () => loadDirectory();
document.getElementById("search").oninput = showRows;
document.getElementById("deptFilter").onchange = showRows;
document.getElementById("typeFilter").onchange = showRows;
document.getElementById("reset").onclick = () => {
  for (const id of ["search", "deptFilter", "typeFilter"]) document.getElementById(id).value = "";
  showRows();
  document.getElementById("search").focus();
};
field("departmentId").onchange = () => loadDesignations();
loadDirectory();
