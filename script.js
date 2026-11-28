const API_URL = "http://127.0.0.1:8080/api/optimize";

const sampleCustomers = [
    { id: 1, x: 20, y: 30, demand: 5, address: "", delivered: false, deliveredAt: "" },
    { id: 2, x: 60, y: 20, demand: 8, address: "", delivered: false, deliveredAt: "" },
    { id: 3, x: 80, y: 70, demand: 4, address: "", delivered: false, deliveredAt: "" },
    { id: 4, x: 30, y: 80, demand: 6, address: "", delivered: false, deliveredAt: "" }
];

let customers = sampleCustomers.map(c => ({ ...c }));

const $ = id => document.getElementById(id);

function toLocalDateTimeValue(date) {
    const pad = n => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function renderCustomers() {
    const body = $("customerTableBody");
    if (!body) return;

    body.innerHTML = customers.map(c => `
        <tr data-id="${c.id}" class="${c.delivered ? "parcel-delivered" : ""}">
            <td><strong>#${c.id}</strong></td>
            <td><input type="text" aria-label="Parcel ${c.id} delivery address" data-field="address"
                placeholder="Street, building or place" value="${escapeHTML(c.address || "")}"></td>
            <td><input type="number" min="1" step="1" aria-label="Parcel ${c.id} load"
                data-field="demand" value="${c.demand}"></td>
            <td><label class="delivered-check"><input type="checkbox" data-field="delivered" ${c.delivered ? "checked" : ""}> <span>${c.delivered ? "Delivered" : "Not yet"}</span></label></td>
            <td><input type="datetime-local" aria-label="Parcel ${c.id} delivery date and time" data-field="deliveredAt"
                value="${escapeHTML(c.deliveredAt || "")}" ${c.delivered ? "" : "disabled"}></td>
            <td><button type="button" class="remove-customer" data-remove="${c.id}" aria-label="Remove parcel ${c.id}">×</button></td>
        </tr>
    `).join("");

    body.querySelectorAll("input").forEach(input => {
        input.addEventListener("change", event => {
            const row = event.target.closest("tr");
            const id = Number(row.dataset.id);
            const customer = customers.find(c => c.id === id);
            if (!customer) return;

            const field = event.target.dataset.field;
            if (field === "address") {
                customer.address = event.target.value.trim();
                updateMapPreview();
                hideOldResults();
                setStatus("Delivery address saved.");
                return;
            }
            if (field === "delivered") {
                customer.delivered = event.target.checked;
                customer.deliveredAt = customer.delivered ? toLocalDateTimeValue(new Date()) : "";
                renderCustomers();
                setStatus(customer.delivered ? `Parcel #${customer.id} marked delivered.` : `Parcel #${customer.id} marked not delivered.`);
                return;
            }
            if (field === "deliveredAt") {
                customer.deliveredAt = event.target.value;
                setStatus("Delivery date and time updated.");
                return;
            }
            const value = Number(event.target.value);
            if (!Number.isFinite(value) || !Number.isInteger(value) || value < 1) {
                setStatus("Parcel load must be a positive whole number.", "error");
                event.target.value = customer[field];
                return;
            }
            customer[field] = value;
            updateSummary();
            hideOldResults();
            setStatus("Parcel details updated.");
        });
    });

    body.querySelectorAll("[data-remove]").forEach(button => {
        button.addEventListener("click", () => {
            const id = Number(button.dataset.remove);
            customers = customers.filter(c => c.id !== id);
            renderCustomers();
            updateSummary();
            hideOldResults();
            setStatus("Parcel removed.");
        });
    });

    updateSummary();
}

function updateSummary() {
    const totalDemand = customers.reduce((sum, c) => sum + c.demand, 0);
    const capacity = Number($("vehicleCapacity")?.value) || 0;

    if ($("customerCountTag"))
        $("customerCountTag").textContent =
            `${customers.length} delivery location${customers.length === 1 ? "" : "s"}`;

    if ($("summaryCustomers"))
        $("summaryCustomers").textContent = customers.length;

    if ($("summaryDemand"))
        $("summaryDemand").textContent = totalDemand;

    if ($("summaryCapacity"))
        $("summaryCapacity").textContent = capacity;

    if ($("summaryVehicles"))
        $("summaryVehicles").textContent =
            capacity > 0 ? Math.ceil(totalDemand / capacity) : "—";
}

function setStatus(message, type = "") {
    const status = $("optimizerStatus");
    if (!status) return;

    status.textContent = message;
    status.className = "form-note" + (type ? " " + type : "");
}

function hideOldResults() {
    const results = $("customResults");
    if (results) results.style.display = "none";
}

function resetSample() {
    customers = sampleCustomers.map(c => ({ ...c }));

    $("depotX").value = 50;
    $("depotY").value = 50;
    $("vehicleCapacity").value = 15;
    $("depotAddress").value = "";

    renderCustomers();
    hideOldResults();
    updateMapPreview();
    setStatus("Sample dataset restored.");
}

function addCustomer() {
    if (customers.length >= 100) {
        setStatus("Maximum of 100 customers reached.", "error");
        return;
    }

    const nextId = customers.length
        ? Math.max(...customers.map(c => c.id)) + 1
        : 1;

    customers.push({ id: nextId, x: 50 + customers.length * 7, y: 50 + customers.length * 5, demand: 3, address: "", delivered: false, deliveredAt: "" });

    renderCustomers();
    hideOldResults();
    updateMapPreview();
    setStatus("New parcel added. Enter its address and load.");
}

function validateDataset() {
    const capacity = Number($("vehicleCapacity").value);
    const depotX = Number($("depotX").value);
    const depotY = Number($("depotY").value);

    if (!Number.isFinite(depotX) || !Number.isFinite(depotY)) {
        setStatus("Depot coordinates must be valid numbers.", "error");
        return false;
    }

    if (!Number.isInteger(capacity) || capacity < 1) {
        setStatus("Vehicle capacity must be a positive whole number.", "error");
        return false;
    }

    if (customers.length === 0) {
        setStatus("Add at least one customer before optimizing.", "error");
        return false;
    }

    if (customers.some(c => c.demand > capacity)) {
        setStatus(
            "At least one customer demand exceeds vehicle capacity. Increase capacity or reduce that demand.",
            "error"
        );
        return false;
    }

    return true;
}

function buildGoogleMapsDirections(route) {
    const depotAddress = ($("depotAddress")?.value || "").trim();
    if (!depotAddress) return "";
    const stopValues = Array.isArray(route.stops) ? route.stops : [];
    const orderedLocations = [];
    for (const stop of stopValues) {
        const label = String(stop);
        if (label === "0" || /depot/i.test(label)) {
            orderedLocations.push(depotAddress);
            continue;
        }
        const match = label.match(/\d+/);
        if (!match) continue;
        const customer = customers.find(c => c.id === Number(match[0]));
        if (customer && customer.address) orderedLocations.push(customer.address);
    }
    if (orderedLocations.length < 2) return "";
    // Use the first and last route locations as origin/destination; intermediate stops become waypoints.
    const origin = orderedLocations[0];
    const destination = orderedLocations[orderedLocations.length - 1];
    const waypoints = orderedLocations.slice(1, -1);
    const params = new URLSearchParams({
        api: "1",
        origin,
        destination,
        travelmode: "driving"
    });
    if (waypoints.length) params.set("waypoints", waypoints.join("|"));
    return "https://www.google.com/maps/dir/?" + params.toString();
}

function updateMapPreview() {
    const depotAddress = ($("depotAddress")?.value || "").trim();
    const firstCustomerAddress = customers.find(c => (c.address || "").trim())?.address || "";
    const query = depotAddress || firstCustomerAddress;
    const frame = $("googleMapFrame");
    const link = $("openGoogleMaps");
    if (query) {
        const encoded = encodeURIComponent(query);
        if (frame) frame.src = `https://maps.google.com/maps?q=${encoded}&output=embed`;
        if (link) link.href = `https://www.google.com/maps/search/?api=1&query=${encoded}`;
    } else {
        if (frame) frame.src = "https://maps.google.com/maps?q=India&output=embed";
        if (link) link.href = "https://maps.google.com/";
    }
}

function displayCustomResults(result) {
    const container = $("customResults");
    const body = $("customResultsBody");
    const driverName = ($("driverName")?.value || "").trim();
    const driverPhone = ($("driverPhone")?.value || "").trim();
    const driverVehicle = ($("driverVehicle")?.value || "").trim();
    const driverInfo = (driverName || driverPhone || driverVehicle)
        ? `<div class="driver-assignment"><strong>Delivery person:</strong> ${escapeHTML(driverName || "Not provided")}<br>
           <strong>Phone:</strong> ${escapeHTML(driverPhone || "Not provided")}<br>
           <strong>Vehicle registration:</strong> ${escapeHTML(driverVehicle || "Not provided")}</div>`
        : `<div class="driver-assignment">Delivery-person details have not been entered yet.</div>`;

    body.innerHTML = `
        <div class="custom-result-card">
            <strong>Route plan summary</strong>
            <p>Algorithm: ${escapeHTML(result.algorithm)}</p>
            <p>Total route distance: ${Number(result.totalDistance).toFixed(2)} distance units</p>
            <p>Vehicles assigned: ${result.vehiclesUsed}</p>
            <p>Delivery locations: ${customers.length}</p>
            <p>Capacity utilization: ${Number(result.capacityUtilization).toFixed(1)}%</p>
            ${driverInfo}
        </div>
        ${result.routes.map(route => {
            const directionsUrl = buildGoogleMapsDirections(route);
            return `
            <div class="custom-result-card">
                <strong>Delivery route ${route.vehicle}</strong>
                <p>Start / end: ${escapeHTML($("depotAddress")?.value.trim() || "Depot coordinates")}</p>
                <p>Stop sequence: ${route.stops.map(escapeHTML).join(" → ")}</p>
                <p>Assigned load: ${route.load}/${route.capacity}</p>
                <p>Route distance: ${Number(route.distance).toFixed(2)} distance units</p>
                ${directionsUrl
                    ? `<a class="route-direction-link" href="${escapeHTML(directionsUrl)}" target="_blank" rel="noopener noreferrer">View driving directions in Google Maps ↗</a>`
                    : `<p>Enter the depot address and the addresses for this route's stops to create Google Maps directions.</p>`}
            </div>`;
        }).join("")}
    `;
    container.style.display = "block";
    updateMapPreview();
}

async function optimizeCustomNetwork() {
    if (!validateDataset()) return;

    const button = $("runCustomOptimization");
    const oldText = button.textContent;

    button.disabled = true;
    button.textContent = "Optimizing...";

    const payload = {
        depot: {
            x: Number($("depotX").value),
            y: Number($("depotY").value)
        },
        capacity: Number($("vehicleCapacity").value),
        customers: customers.map(c => ({
            id: c.id,
            x: c.x,
            y: c.y,
            demand: c.demand
        }))
    };

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok)
            throw new Error(result.error || "Optimization request failed.");

        displayCustomResults(result);
        setStatus("Optimization completed successfully.", "success");
    } catch (error) {
        console.error("RouteIQ optimization error:", error);
        setStatus(
            error.message || "Could not connect to the C++ optimization API. Check that the server is running.",
            "error"
        );
    } finally {
        button.disabled = false;
        button.textContent = oldText;
    }
}

function optimizeDashboard() {
    const button = $("optimizeBtn");
    if (!button) return;

    button.disabled = true;
    const oldText = button.innerHTML;
    button.textContent = "Optimizing...";

    fetch(API_URL)
        .then(response => {
            if (!response.ok) throw new Error("API request failed.");
            return response.json();
        })
        .then(result => {
            $("distanceValue").innerHTML =
                `${Number(result.totalDistance).toFixed(2)} <small>units</small>`;
            $("vehicleValue").innerHTML =
                `${String(result.vehiclesUsed).padStart(2, "0")} <small>vehicles</small>`;
            $("locationValue").innerHTML =
                `${String(result.customerCount).padStart(2, "0")} <small>stops</small>`;
            $("utilValue").innerHTML =
                `${Number(result.capacityUtilization).toFixed(1)}<small>%</small>`;

            alert(
                `Optimization complete!\n` +
                `Algorithm: ${result.algorithm}\n` +
                `Vehicles: ${result.vehiclesUsed}\n` +
                `Total route distance: ${Number(result.totalDistance).toFixed(2)} distance units`
            );
        })
        .catch(error => {
            console.error(error);
            alert("Could not connect to the C++ API. Check that server.exe is running.");
        })
        .finally(() => {
            button.disabled = false;
            button.innerHTML = oldText;
            if ($("googleMapFrame")) updateMapPreview();
if (window.lucide) window.lucide.createIcons();
        });
}

if ($("customerTableBody")) {
    renderCustomers();

    $("addCustomerBtn").addEventListener("click", addCustomer);
    $("resetCustomersBtn").addEventListener("click", resetSample);
    $("runCustomOptimization").addEventListener("click", optimizeCustomNetwork);

    $("vehicleCapacity").addEventListener("input", () => {
        updateSummary();
        hideOldResults();
    });

    ["depotX", "depotY"].forEach(id => {
        $(id).addEventListener("change", hideOldResults);
    });
    if ($("depotAddress")) {
        $("depotAddress").addEventListener("change", () => {
            updateMapPreview();
            hideOldResults();
        });
        $("depotAddress").addEventListener("input", updateMapPreview);
    }
}

if ($("optimizeBtn")) {
    $("optimizeBtn").addEventListener("click", optimizeDashboard);
}

document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
        button.classList.add("active");
        const page = button.dataset.page;
        const overviewVisible = page === "overview";
        document.querySelectorAll(
            ".main > .topbar, .main > .welcome, .main > .section-heading, " +
            ".main > .stats-grid, .main > .content-grid, .main > footer"
        ).forEach(element => { element.style.display = overviewVisible ? "" : "none"; });
        if ($("optimizerPage")) $("optimizerPage").style.display = page === "optimizer" ? "block" : "none";
        if ($("performancePage")) $("performancePage").style.display = page === "performance" ? "block" : "none";
    });
});

if ($("googleMapFrame")) updateMapPreview();
if (window.lucide) window.lucide.createIcons();


// ---------- DAA Performance Lab additions (keeps existing C++ API unchanged) ----------
function currentPayload() {
    return {
        depot: { x: Number($("depotX").value), y: Number($("depotY").value) },
        capacity: Number($("vehicleCapacity").value),
        customers: customers.map(c => ({ id: c.id, x: Number(c.x), y: Number(c.y), demand: Number(c.demand) }))
    };
}
function euclidean(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function formatNum(n) { return Number.isFinite(n) ? n.toFixed(2) : "—"; }
function nearestNeighbourPlan(payload) {
    const depot=payload.depot, cap=payload.capacity;
    const remaining=payload.customers.map(c=>({...c}));
    const routes=[];
    while(remaining.length) {
        let current=depot, load=0, route=[0], dist=0;
        while(true) {
            let bestIndex=-1, bestDistance=Infinity;
            for(let i=0;i<remaining.length;i++) {
                const c=remaining[i];
                if(load+c.demand>cap) continue;
                const d=euclidean(current,c);
                if(d<bestDistance) {bestDistance=d;bestIndex=i;}
            }
            if(bestIndex<0) break;
            const next=remaining.splice(bestIndex,1)[0];
            dist+=bestDistance; load+=next.demand; route.push(next.id); current=next;
        }
        dist+=euclidean(current,depot); route.push(0);
        if(route.length===2) throw new Error("A customer cannot fit within vehicle capacity.");
        routes.push({stops:route,load,distance:dist,capacity:cap});
    }
    return {routes,totalDistance:routes.reduce((s,r)=>s+r.distance,0),vehiclesUsed:routes.length};
}
async function compareAlgorithms() {
    const status=$("compareStatus"), target=$("comparisonResults"), button=$("compareAlgorithmsBtn");
    if(!validateDataset()) { status.textContent="Fix the dataset in Route Optimizer first."; return; }
    button.disabled=true; button.textContent="Comparing…"; target.innerHTML="";
    try {
        const payload=currentPayload();
        const t0=performance.now();
        const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
        const cw=await response.json();
        const cwMs=performance.now()-t0;
        if(!response.ok) throw new Error(cw.error||"C++ optimizer request failed.");
        const t1=performance.now();
        const nn=nearestNeighbourPlan(payload);
        const nnMs=performance.now()-t1;
        const diff=nn.totalDistance-cw.totalDistance;
        const pct=cw.totalDistance>0?(diff/cw.totalDistance)*100:0;
        target.innerHTML=`
          <div class="lab-card"><h3>Clarke–Wright Savings (C++ backend)</h3>
            <div class="lab-metric-row"><span>Total distance</span><strong>${formatNum(cw.totalDistance)} coordinate units</strong></div>
            <div class="lab-metric-row"><span>Routes / vehicles</span><strong>${cw.vehiclesUsed}</strong></div>
            <div class="lab-metric-row"><span>API round-trip time</span><strong>${cwMs.toFixed(2)} ms</strong></div>
          </div>
          <div class="lab-card"><h3>Nearest Neighbour (browser baseline)</h3>
            <div class="lab-metric-row"><span>Total distance</span><strong>${formatNum(nn.totalDistance)} coordinate units</strong></div>
            <div class="lab-metric-row"><span>Routes / vehicles</span><strong>${nn.vehiclesUsed}</strong></div>
            <div class="lab-metric-row"><span>Browser calculation time</span><strong>${nnMs.toFixed(3)} ms</strong></div>
          </div>
          <div class="lab-card"><h3>Comparison</h3>
            <div class="lab-metric-row"><span>Distance difference (NN − CW)</span><strong>${formatNum(diff)}</strong></div>
            <div class="lab-metric-row"><span>Difference as % of Clarke–Wright distance</span><strong>${formatNum(pct)}%</strong></div>
            <p class="form-note">Positive difference means Clarke–Wright has a shorter distance for this dataset. Timing is not a strict apples-to-apples comparison because one measurement includes HTTP/API overhead and the other is local JavaScript.</p>
          </div>`;
        status.textContent="Comparison completed using the current optimizer dataset.";
    } catch(e) { status.textContent=e.message; status.className="form-note error"; }
    finally { button.disabled=false; button.textContent="Compare algorithms →"; }
}
function calculateSavings() {
    const target=$("savingsResults");
    if(!validateDataset()) { target.innerHTML='<p class="form-note error">Fix the dataset in Route Optimizer first.</p>'; return; }
    const p=currentPayload(), depot=p.depot, cs=p.customers;
    const rows=[];
    for(let i=0;i<cs.length;i++) for(let j=i+1;j<cs.length;j++) {
        const a=cs[i],b=cs[j];
        rows.push({i:a.id,j:b.id,s:euclidean(depot,a)+euclidean(depot,b)-euclidean(a,b)});
    }
    rows.sort((a,b)=>b.s-a.s);
    target.innerHTML=rows.length?`<div class="lab-table-wrap"><table class="lab-table"><thead><tr><th>Rank</th><th>Stop pair</th><th>Saving</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td>${r.i} + ${r.j}</td><td>${formatNum(r.s)} units</td></tr>`).join("")}</tbody></table></div><p class="form-note">Higher savings means the combined trip is shorter than serving those two stops on separate depot round trips. The algorithm still checks route endpoints and vehicle capacity before merging.</p>`:'<p class="form-note">Add at least two customers to calculate savings.</p>';
}
function benchmarkNearestNeighbour(points, capacity) {
    return nearestNeighbourPlan({depot:{x:50,y:50},capacity,customers:points}).totalDistance;
}
function runBenchmark() {
    const target=$("benchmarkResults");
    const sizes=[5,10,20,40,60,80];
    const rows=[];
    for(const n of sizes) {
        const points=Array.from({length:n},(_,i)=>({id:i+1,x:((i*37+13)%101),y:((i*53+29)%101),demand:1+(i%4)}));
        const start=performance.now();
        // Repeat a few times so very small datasets have measurable timings.
        let checksum=0;
        for(let repeat=0;repeat<10;repeat++) checksum+=benchmarkNearestNeighbour(points,15);
        const elapsed=(performance.now()-start)/10;
        rows.push({n,ms:elapsed,checksum});
    }
    const max=Math.max(...rows.map(r=>r.ms),0.001);
    target.innerHTML=rows.map(r=>`<div class="bar-row"><span>${r.n} stops</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(2,r.ms/max*100)}%"></div></div><strong>${r.ms.toFixed(3)} ms</strong></div>`).join("")+
      `<p class="form-note">Benchmark method: capacity-aware Nearest Neighbour, 10 runs per dataset, generated coordinates. This empirically measures the baseline implementation only; it is not a formal proof of asymptotic complexity.</p>`;
}
if($("compareAlgorithmsBtn")) $("compareAlgorithmsBtn").addEventListener("click",compareAlgorithms);
if($("showSavingsBtn")) $("showSavingsBtn").addEventListener("click",calculateSavings);
if($("runBenchmarkBtn")) $("runBenchmarkBtn").addEventListener("click",runBenchmark);
