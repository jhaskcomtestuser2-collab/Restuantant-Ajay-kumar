async function testSecurity() {
  console.log("--------------------------------------------------");
  console.log("Testing /admin access protection against customers");
  console.log("--------------------------------------------------");

  try {
    const res = await fetch("http://localhost:3000/admin", {
      redirect: "manual",
    });

    console.log("Status code for unauthenticated /admin:", res.status);
    const location = res.headers.get("location");
    console.log("Redirect Location header:", location);

    if (res.status === 307 || res.status === 302 || res.status === 308) {
      if (location && location.includes("/auth")) {
        console.log("✅ PASS: Unauthenticated customers are BLOCKED and REDIRECTED to /auth!");
      } else {
        console.log("⚠️ Redirected, but target is:", location);
      }
    } else {
      console.log("❌ FAIL: Status was not a redirect:", res.status);
    }
  } catch (e) {
    console.log("Server not reachable on http://localhost:3000 yet:", e.message);
  }
}

testSecurity();
