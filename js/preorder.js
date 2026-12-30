/*
  Issue I print preorders (Issues page).
  The order is saved to the "Preorders" tab of the submissions Sheet, then the reader pays with PayPal.
*/
const preorderForm = document.getElementById("preorder-form");

if (preorderForm) {
    const status = document.getElementById("preorder-status");
    const button = preorderForm.querySelector('button[type="submit"]');

    preorderForm.addEventListener("submit", async event => {
        event.preventDefault();
        status.classList.remove("error");

        // Check the required fields before sending.
        const required = ["name", "email", "address", "city", "state", "zip"];
        const empty = required.find(name => !preorderForm[name].value.trim());
        if (empty) {
            status.textContent = "Please fill in your name, email and full address.";
            status.classList.add("error");
            preorderForm[empty].focus();
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(preorderForm.email.value.trim())) {
            status.textContent = "Enter a valid email address.";
            status.classList.add("error");
            preorderForm.email.focus();
            return;
        }
        if (!/^\d{5}(-\d{4})?$/.test(preorderForm.zip.value.trim())) {
            status.textContent = "The ZIP code should be 5 digits.";
            status.classList.add("error");
            preorderForm.zip.focus();
            return;
        }

        button.disabled = true;
        status.textContent = "Saving your order…";
        try {
            const order = { type: "preorder", website: preorderForm.website.value };
            ["name", "email", "copies", "address", "address2", "city", "state", "zip", "notes"]
                .forEach(name => { order[name] = preorderForm[name].value.trim(); });

            const response = await fetch(INBOX_URL, { method: "POST", body: JSON.stringify(order) });
            const result = await response.json();
            if (!result.ok) throw new Error(result.error || "The order wasn't saved.");

            document.getElementById("po-number").textContent = result.order;
            const payText = document.getElementById("po-pay-text");
            const payButton = document.getElementById("po-pay");
            if (PREORDER_PAY_URL) {
                const copies = Number(order.copies);
                payText.textContent = `To finish, pay with PayPal: choose ${copies} ${copies === 1 ? "copy" : "copies"} ($${result.total}), and add your order number, ${result.order}, in the order-number box so we can match your payment.`;
                payButton.href = PREORDER_PAY_URL;
                payButton.hidden = false;
            } else {
                payText.textContent = `We'll email you a PayPal link for $${result.total} within a couple of days. Your copy is mailed in early February.`;
            }
            preorderForm.hidden = true;
            const receipt = document.getElementById("preorder-receipt");
            receipt.hidden = false;
            receipt.focus();
        } catch (err) {
            status.textContent = "Your order didn't go through. Try again in a moment, or email us at thespecimenreview@gmail.com.";
            status.classList.add("error");
        } finally {
            button.disabled = false;
        }
    });
}
