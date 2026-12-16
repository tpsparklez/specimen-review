/*
  Newsletter signup. Any <form class="newsletter"> on a page works.
  The email is saved to the "Newsletter" tab of the submissions Sheet.
*/
document.querySelectorAll("form.newsletter").forEach(form => {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector("button");
    const status = form.querySelector(".newsletter-status");

    form.addEventListener("submit", async event => {
        event.preventDefault();
        status.classList.remove("error");
        const email = input.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            status.textContent = "Enter a valid email address.";
            status.classList.add("error");
            input.focus();
            return;
        }
        button.disabled = true;
        status.textContent = "Signing you up…";
        try {
            const response = await fetch(INBOX_URL, {
                method: "POST",
                body: JSON.stringify({ type: "newsletter", email: email, website: form.website.value })
            });
            const result = await response.json();
            if (!result.ok) throw new Error(result.error);
            form.querySelector(".newsletter-row").hidden = true;
            status.textContent = "You're on the list. We'll email you when new issues come out.";
        } catch (err) {
            status.textContent = "That didn't go through. Try again in a moment, or email us at thespecimenreview@gmail.com.";
            status.classList.add("error");
        } finally {
            button.disabled = false;
        }
    });
});
