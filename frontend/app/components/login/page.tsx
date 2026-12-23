"use client";

import { useCallback, useEffect, useRef } from "react";
import { useState } from "react";
import { API_BASE } from "@/lib/api";
import "./login.css";



// 1. Render the login UI (username, password, and Sign In button).
// 2. When the user clicks Sign In, the handleLogin() function is triggered.
// 3. Request a CSRF token/session from the backend before login.
// 4. Send a POST request to the login endpoint with the username and password.
// 5. The backend validates the credentials against the stored user data in the database.
// 6. If authentication is successful, the backend returns the user's role.
// 7. Based on the returned role, redirect the user to the appropriate dashboard.

export default function LoginPage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const csrfRequestRef = useRef<Promise<boolean> | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [loginNotice, setLoginNotice] = useState("");

  const prepareLoginSession = useCallback(() => {
    if (!csrfRequestRef.current) {
      csrfRequestRef.current = fetch(`${API_BASE}/csrf`)
        .then((response) => response.ok)
        .catch(() => false)
        .then((ok) => {
          // Do not cache failures: Render may still be waking up on the first request.
          if (!ok) csrfRequestRef.current = null;
          return ok;
        });
    }
    return csrfRequestRef.current;
  }, []);

  useEffect(() => {
    // Start the session/CSRF request while the user enters their credentials.
    void prepareLoginSession();
    const notice = sessionStorage.getItem("smartstore-login-notice");
    if (notice) {
      setLoginNotice(notice);
      sessionStorage.removeItem("smartstore-login-notice");
    }
  }, [prepareLoginSession]);
//paralox start
  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;

    const canvas = canvasElement;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width: number;
    let height: number;
    const squareSize = 80;

    let grid: {
      x: number;
      y: number;
      alpha: number;
      fading: boolean;
      lastTouched: number;
    }[] = [];
    let animationFrame = 0;
    let isActive = true;

    function initGrid() {
      grid = [];
      for (let x = 0; x < width; x += squareSize) {
        for (let y = 0; y < height; y += squareSize) {
          grid.push({ x, y, alpha: 0, fading: false, lastTouched: 0 });
        }
      }
    }
//resize the canvas and initialize the grid
    function resizeCanvas() {
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      canvas.style.width = width + "px";
      canvas.style.height = height + "px";

      const context = canvas.getContext("2d");
      if (!context) return;

      context.setTransform(1, 0, 0, 1, 0, 0);
      context.scale(dpr, dpr);

      initGrid();
    }

    function getCellAt(x: number, y: number) {
      const cellX = Math.floor(x / squareSize) * squareSize;
      const cellY = Math.floor(y / squareSize) * squareSize;
      return grid.find((c) => c.x === cellX && c.y === cellY);
    }

    function handleMouseMove(e: MouseEvent) {
      const cell = getCellAt(e.clientX, e.clientY);
      if (cell && cell.alpha === 0) {
        cell.alpha = 1;
        cell.lastTouched = Date.now();
        cell.fading = false;
      }
    }

    function drawGrid() {
      const context = canvas.getContext("2d");
      if (!context) return;

      context.clearRect(0, 0, width, height);

      const now = Date.now();
      grid.forEach((cell) => {
        if (cell.alpha > 0 && !cell.fading && now - cell.lastTouched > 500) {
          cell.fading = true;
        }

        if (cell.fading) {
          cell.alpha -= 0.02;
          if (cell.alpha <= 0) {
            cell.alpha = 0;
            cell.fading = false;
          }
        }

        if (cell.alpha > 0) {
          const cx = cell.x + squareSize / 2;
          const cy = cell.y + squareSize / 2;

          const gradient = context.createRadialGradient(cx, cy, 5, cx, cy, squareSize);
          gradient.addColorStop(0, `rgba(0,255,204,${cell.alpha})`);
          gradient.addColorStop(1, `rgba(0,255,204,0)`);

          context.strokeStyle = gradient;
          context.lineWidth = 1.3;
          context.strokeRect(cell.x + 0.5, cell.y + 0.5, squareSize - 1, squareSize - 1);
        }
      });

      if (isActive) animationFrame = requestAnimationFrame(drawGrid);
    }

    resizeCanvas();
    drawGrid();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      isActive = false;
      cancelAnimationFrame(animationFrame);
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);
//paralox end

//this function handle the loginn process and 
//redirect thir appropriate user role dasgboard
const handleLogin = async () => {
  if (isSigningIn) return;
  setIsSigningIn(true);
  try {
    let csrfResponseOk = await prepareLoginSession();
    if (!csrfResponseOk) csrfResponseOk = await prepareLoginSession();
    //if the csrf response is not ok, alert the user and return 
    if (!csrfResponseOk) {
      alert("Could not start a secure login session. Please try again.");
      return;
    }
//fetch the login endpoint with the username and password
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username, password }),
    });

    if (!res.ok) {
      const message = await res.text();
      alert(message || "Login failed");
      return;
    }

    const role = (await res.text()).trim().toLowerCase();
//if condition to check role and redirect to their appropriate dashboard
    if (role === "admin") {
      window.location.href = "/admindashboard";
    } else if (role === "manager") {
      window.location.href = "/managerdashboard";
    } else if (role === "cashier") {
      window.location.href = "/cashierdashboard";
    } else if (role === "stock_manager" || role === "stockmanager" || role === "stockmng") {
      window.location.href = "/admindashboard/stock";
    } else {
      alert("Logged in, but this role has no dashboard: " + role);
    }
//if there is an error in the login process, catch it and alert the user
  } catch (err) {
    console.error(err);
    alert("Could not connect to the server. Check the deployment and try again.");
  } finally {
    setIsSigningIn(false);
  }
};

//ui login box with input fields for username & psw, button
  return (
    <div className="login-container">
      <canvas ref={canvasRef}></canvas>

      <div className="login-box">
        <h2>LOGIN</h2>
        {loginNotice && (
          <div className="login-notice" role="alert">
            <strong>Sign in required</strong>
            <span>{loginNotice}</span>
          </div>
        )}
        <div className="input-group">
          <input type="text" 
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)} 
          />
          <input type="password" 
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)} 
          />
        </div>
        <button onClick={handleLogin} disabled={isSigningIn}>
          {isSigningIn ? "Signing in…" : "Sign In"}
        </button>
      </div>
    </div>
  );
}
