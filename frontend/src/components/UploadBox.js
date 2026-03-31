import React, { useState } from "react";
import { analyzeFile } from "../api";

function UploadBox({ setData, setFile }) {
  const [file, setLocalFile] = useState(null);

  const handleUpload = async () => {
    if (!file) return alert("Upload CSV first");

    try {
      const res = await analyzeFile(file);
      setData(res.data);
      setFile(file); // 🔥 store file for PDF
    } catch (err) {
      alert("API error. Check backend.");
      console.error(err);
    }
  };

  return (
    <div className="card">
      <input
        type="file"
        onChange={(e) => setLocalFile(e.target.files[0])}
      />
      <button onClick={handleUpload}>Analyze</button>
    </div>
  );
}

export default UploadBox;