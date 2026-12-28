import { useEffect, useState } from "react";

const API = "/api";

export default function App() {
  const [students, setStudents] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("Loading students...");
  const [busy, setBusy] = useState(false);

  async function loadStudents() {
    try {
      const response = await fetch(`${API}/students`);
      if (!response.ok) throw new Error("Could not load students");
      setStudents(await response.json());
      setMessage("");
    } catch (error) {
      setMessage(`${error.message}. Check that the API and database are running.`);
    }
  }

  useEffect(() => { loadStudents(); }, []);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`${API}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to add student");
      setName("");
      setEmail("");
      setMessage("Student added successfully.");
      await loadStudents();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <header>
        <p className="eyebrow">THREE-TIER DEMO</p>
        <h1>Student Manager</h1>
        <p className="sub">React frontend · Python Flask API · MySQL database</p>
      </header>

      <section className="panel">
        <h2>Add a student</h2>
        <form onSubmit={submit}>
          <label>Name<input value={name} onChange={e => setName(e.target.value)} placeholder="Enter full name" required /></label>
          <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" required /></label>
          <button disabled={busy}>{busy ? "Saving..." : "Add student"}</button>
        </form>
        {message && <p className="message" role="status">{message}</p>}
      </section>

      <section className="panel">
        <div className="list-heading"><h2>Students</h2><button className="secondary" onClick={loadStudents}>Refresh</button></div>
        {students.length === 0 ? <p className="empty">No students yet. Add the first student above.</p> : (
          <div className="table-wrap"><table><thead><tr><th>ID</th><th>Name</th><th>Email</th></tr></thead>
            <tbody>{students.map(student => <tr key={student.id}><td>{student.id}</td><td>{student.name}</td><td>{student.email}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>
      <footer>Demo application deployed with Docker Compose and GitHub Actions.</footer>
    </main>
  );
}
