"use client";

import { useState } from "react";

type Option = { value: string; label: string };

export function LeaveTypeControl({ options }: { options: Option[] }) {
  const [type, setType] = useState(options[0]?.value ?? "");
  const attestation = type === "ATESTADO";

  return <>
    <label>Tipo<select name="type" value={type} onChange={event => setType(event.currentTarget.value)}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select></label>
    <label>{attestation
      ? "Documento do atestado (obrigatório) - PDF, JPG, PNG ou WEBP, até 5 MB"
      : "Anexo opcional (até 5 MB)"}
      <input type="file" name="attachment" required={attestation}
        accept={attestation ? ".pdf,.jpg,.jpeg,.png,.webp" : ".jpg,.jpeg,.pdf,.png"} />
    </label>
  </>;
}
