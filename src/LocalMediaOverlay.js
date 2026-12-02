import React, { useState } from "react";
import { Button, Input, Label, Modal, surfaces } from "./ui";
import { media, addMedia } from "./media";
export default function LocalMediaOverlay({ open, onClose, onConfirm }) {
  const [selected, setSelected] = useState(1);
  const [, refresh] = useState(0);
  const [error, setError] = useState("");
  if (!open) return null;
  return (
    <Modal title="Local media library" onClose={onClose}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Local media library"
      >
        <p>
          Images stay in this browser session. Shared links contain XML files
          only.
        </p>
        <div className="media-grid">
          {media.map((item) => (
            <Button
              key={item.id}
              className={
                selected === item.id ? "media-item selected" : "media-item"
              }
              onClick={() => setSelected(item.id)}
            >
              <img src={item.url} alt="" />
              <span>{item.title}</span>
            </Button>
          ))}
        </div>
        <Label className="upload-button">
          Upload an image
          <Input
            type="file"
            accept="image/*"
            onChange={async (e) => {
              try {
                const item = await addMedia(e.target.files[0]);
                setSelected(item.id);
                refresh((n) => n + 1);
              } catch (err) {
                setError(err.message);
              }
            }}
          />
        </Label>
        {error && <p role="alert">{error}</p>}
        <footer>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            className="primary"
            onClick={() =>
              onConfirm(media.find((item) => item.id === selected))
            }
          >
            Select image
          </Button>
        </footer>
      </section>
    </Modal>
  );
}
