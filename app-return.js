const p = new URLSearchParams(location.search);
const order = (p.get("paid_order") || "").replace(/[^0-9a-fA-F-]/g, "");
const paid = p.get("paid") === "1" ? "1" : "0";
const target = "havikogast://paid?order=" + order + "&paid=" + paid;
document.getElementById("open").href = target;
location.replace(target);
