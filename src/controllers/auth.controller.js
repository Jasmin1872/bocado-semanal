import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Provider from "../models/Provider.js";
import { encryptionKey, validFile, saveDocument } from "./secureFiles.js";

export async function registerProvider(req, res) {
    let session;
    try {
        let data;
        try { data = JSON.parse(req.body.data || "{}"); }
        catch { return res.status(400).json({ message: "Datos de registro inválidos" }); }
        const { name, lastName, phone, email, password, providerData } = data;
        const address = providerData?.domicilio;
        const fields = ["calle", "numeroExterior", "colonia", "codigoPostal", "ciudad", "estado"];
        const texts = [name, lastName, phone, email, password, providerData?.nombreNegocio,
            providerData?.razonSocial, providerData?.descripcionNegocio, providerData?.rfc];
        if (texts.some((value) => typeof value !== "string" || !value.trim()) ||
            password.length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(providerData.rfc.trim().toUpperCase()) ||
            !address || fields.some((field) => typeof address[field] !== "string" || !address[field].trim()) ||
            !/^\d{5}$/.test(address.codigoPostal.trim()) ||
            (address.numeroInterior !== undefined && typeof address.numeroInterior !== "string")) {
            return res.status(400).json({ message: "Revisa los datos de registro" });
        }
        const identification = req.files?.identificacion?.[0];
        const tax = req.files?.constanciaFiscal?.[0];
        const proof = req.files?.comprobanteDomicilio?.[0];
        const logo = req.files?.logo?.[0];
        if (!validFile(identification) || !validFile(tax) || !validFile(proof) || (logo && !validFile(logo, true))) {
            return res.status(400).json({ message: "Revisa los documentos y el logotipo" });
        }
        try { encryptionKey(); } catch { return res.status(503).json({ message: "La protección de documentos aún no está configurada" }); }
        if (!process.env.JWT_SECRET) return res.status(503).json({ message: "La autenticación aún no está configurada" });
        const cleanEmail = email.trim().toLowerCase();
        if (await User.findOne({ email: cleanEmail })) return res.status(409).json({ message: "El usuario ya existe" });
        const hash = await bcrypt.hash(password, 10);
        const user = new User({ name: name.trim(), email: cleanEmail, password: hash, role: "proveedor" });
        const profile = new Provider({
            reviewStatus: "pendiente", submittedAt: new Date(), reviewHistory: [{ from: "", to: "pendiente", at: new Date() }],
            usuario: user._id, apellidos: lastName.trim(), telefono: phone.trim(),
            nombreNegocio: providerData.nombreNegocio.trim(), razonSocial: providerData.razonSocial.trim(),
            descripcionNegocio: providerData.descripcionNegocio.trim(), rfc: providerData.rfc.trim().toUpperCase(),
            domicilio: Object.fromEntries([...fields, "numeroInterior"].map((field) => [field, (address[field] || "").trim()]))
        });
        session = await mongoose.startSession();
        await session.withTransaction(async () => {
            profile.identificacionOficial = String(await saveDocument(identification, profile._id, "identificacion", session));
            profile.documentosFiscales.constanciaSituacionFiscal = String(await saveDocument(tax, profile._id, "constanciaFiscal", session));
            profile.documentosFiscales.comprobanteDomicilio = String(await saveDocument(proof, profile._id, "comprobanteDomicilio", session));
            if (logo) profile.logo = String(await saveDocument(logo, profile._id, "logo", session));
            await user.save({ session });
            await profile.save({ session });
        });
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
        res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch (e) {
        if (e?.code === 11000) return res.status(409).json({ message: "El usuario ya existe" });
        res.status(500).json({ message: "Error al registrar el proveedor" });
    } finally {
        if (session) await session.endSession();
    }
}

export async function register(req, res) {
    try {
        if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'La autenticación aún no está configurada' });
        const { name, email, password, role } = req.body;

        if (role === "proveedor") return res.status(400).json({ message: "Completa el registro de proveedor" });

        if (typeof name !== "string" || !name.trim() || typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
            typeof password !== "string" || password.length < 6)
            return res.status(400).json({
                message: 'Todos los campos son requeridos'
            });

        const cleanEmail = email.trim().toLowerCase();
        const exists = await User.findOne({ email: cleanEmail });

        if (exists)
            return res.status(409).json({
                message: 'El usuario ya existe'
            });

        const hash = await bcrypt.hash(password, 10);

        const user = new User({
            name: name.trim(),
            email: cleanEmail,
            password: hash,
            role: role === "proveedor" ? "proveedor" : "cliente"
    });

        await user.save();

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

       res.status(201).json({
        token,
        user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
    }
});

    } catch (e) {
        if (e?.code === 11000) return res.status(409).json({ message: 'El usuario ya existe' });
        res.status(500).json({
            message: 'Error del servidor'
        });
        
    }
}

export async function login(req, res) {
    try {
        if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'La autenticación aún no está configurada' });
        const { email, password } = req.body;

        if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
            return res.status(400).json({ message: 'Ingresa tu correo y contraseña' });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });

        if (!user) {
            return res.status(401).json({
                message: 'El correo o la contraseña son incorrectos'
            });
        }

        const ok = await bcrypt.compare(password, user.password);

        if (!ok) {
            return res.status(401).json({
                message: 'El correo o la contraseña son incorrectos'
            });
        }

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            token,
            user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
    }
});
    } catch (e) {
        res.status(500).json({
            message: 'Error del servidor'
        });
    }
}

export async function profile(req, res) {
    const user = await User
        .findById(req.userId)
        .select("_id name email role");

    res.json({ user });
}

export async function updateProfile(req, res) {
    try {
        const name = String(req.body?.name || "").trim();
        const email = String(req.body?.email || "").trim().toLowerCase();

        if (!name || !email) {
            return res.status(400).json({ message: "Indica tu nombre y correo electrónico." });
        }

        if (!/^\S+@\S+\.\S+$/.test(email)) {
            return res.status(400).json({ message: "Ingresa un correo electrónico válido." });
        }

        const existing = await User.findOne({ email, _id: { $ne: req.userId } });
        if (existing) {
            return res.status(409).json({ message: "Ese correo ya está registrado." });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            { name, email },
            { new: true, runValidators: true }
        ).select("_id name email role");

        if (!user) return res.status(404).json({ message: "No encontramos tu cuenta." });
        res.json({ user, message: "Tus datos se actualizaron correctamente." });
    } catch (error) {
        res.status(500).json({ message: "No fue posible actualizar tus datos." });
    }
}
