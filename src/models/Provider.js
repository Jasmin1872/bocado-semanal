
import mongoose from "mongoose";

const providerSchema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    menuPublicationRevision: { type: Number, default: 0 },
    reviewStatus: { type: String, enum: ["pendiente", "aprobado", "rechazado"], default: "pendiente" },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    rejectionReason: { type: String, default: "" },
    resubmittedAt: Date,
    reviewNoticeRead: { type: Boolean, default: true },
    reviewHistory: [{ from: String, to: String, at: Date, admin: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, reason: String }],

    nombreNegocio: { type: String, required: true },
    apellidos: { type: String, required: true },
    telefono: { type: String, required: true },
    identificacionOficial: { type: String, required: true },
    curp: { type: String, default: "" },
    razonSocial: { type: String, required: true },
    descripcionNegocio: { type: String, required: true },
    rfc: { type: String, required: true, uppercase: true },

    domicilio: {
      calle: { type: String, required: true },
      numeroExterior: { type: String, required: true },
      numeroInterior: { type: String, default: "" },
      colonia: { type: String, required: true },
      codigoPostal: { type: String, required: true },
      ciudad: { type: String, required: true },
      estado: { type: String, required: true }
    },

    cuentaBancaria: {
      banco: { type: String, default: "" },
      titular: { type: String, default: "" },
      numeroCuenta: { type: String, default: "" },
      clabe: { type: String, default: "" },
      estadoCuenta: { type: String, default: "" }
    },

    datosBancarios: {
      contenido: { type: Buffer, select: false },
      iv: { type: Buffer, select: false },
      tag: { type: Buffer, select: false },
      estadoCuenta: { type: mongoose.Schema.Types.ObjectId, ref: "SecureDocument", select: false }
    },

    documentosFiscales: {
      constanciaSituacionFiscal: {
        type: String,
        required: true
      },
      comprobanteDomicilio: {
        type: String,
        required: true
      }
    },

    logo: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

export default mongoose.model("Provider", providerSchema);
