function idOf(employee) {
  return employee.employeeId ?? employee.empId ?? employee.id;
}
async function request(path, method = "GET", body) {
  const options = {method, cache:"no-store"};
  if (body !== undefined) {
    options.headers = {"Content-Type":"application/json"};
    options.body = JSON.stringify(body);
  }
  const response = await fetch(API_BASE.replace(/\/$/, "") + "/" + path, options);
  const raw = await response.text();
  let value;
  try { value = raw ? JSON.parse(raw) : null; }
  catch { throw new Error("Unexpected API response (HTTP " + response.status + ")."); }
  if (!response.ok || value?.result === false) {
    throw new Error(value?.message || "Request failed (HTTP " + response.status + ").");
  }
  return value && typeof value === "object" && "result" in value ? value.data : value;
}
function getDepartments() {
  return request("GetDepartments");
}

function getDesignations(departmentId) {
  return request("GetDesignationsByDeptId?deptId=" + encodeURIComponent(departmentId));
}

function getEmployees() {
  return request("GetEmployees");
}

function getEmployee(id) {
  return request(encodeURIComponent(id));
}

function saveEmployee(id, employee) {
  if (id == null) {
    return request("CreateEmployee", "POST", employee);
  }
  return request("UpdateEmployee?id=" + encodeURIComponent(id), "PUT", employee);
}

function deleteEmployee(id) {
  return request("DeleteEmployee?id=" + encodeURIComponent(id), "DELETE");
}
