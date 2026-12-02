import React from "react";
import LocalMediaOverlay from "./LocalMediaOverlay";
export default function LocalMultiMediaOverlay(props) {
  return (
    <LocalMediaOverlay
      {...props}
      onConfirm={(item) => props.onConfirm([item])}
    />
  );
}
