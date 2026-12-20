import nacl from 'tweetnacl';
import { decodeUTF8, encodeBase64, decodeBase64 } from 'tweetnacl-util';

// ဘွဲ့လက်မှတ်တွင် ပါဝင်မည့် အချက်အလက်ပုံစံ
export interface CertificateData {
  keyId?: string;
  uniId: string;        // တက္ကသိုလ် ID (ဥပမာ - "UY-001")
  certId: string;       // လက်မှတ်အမှတ်စဉ် (ဥပမာ - "2026-CS-0045")
  studentName: string;  // ကျောင်းသားအမည်
  degree: string;       // ရရှိသည့်ဘွဲ့ (ဥပမာ - "B.C.Sc (Hons)")
  gradDate: string;     // ဘွဲ့ရသည့်ရက်စွဲ (ဥပမာ - "2026-12-20")
}

// QR Code ထဲတွင် သိမ်းဆည်းမည့် အချက်အလက်ပုံစံ
export interface SignedQRPayload {
  d: CertificateData;   // d = Data (အချက်အလက်)
  s: string;            // s = Signature (ဒစ်ဂျစ်တယ်လက်မှတ်)
}

// ၁။ တက္ကသိုလ်အတွက် Private Key နှင့် Public Key အသစ်ထုတ်ပေးသည့် Function
export function generateUniversityKeys() {
  const keyPair = nacl.sign.keyPair();
  return {
    publicKey: encodeBase64(keyPair.publicKey),
    privateKey: encodeBase64(keyPair.secretKey),
  };
}

// ၂။ ဘွဲ့လက်မှတ်ကို Private Key ဖြင့် လက်မှတ်ထိုးပေးသည့် Function
export function signCertificate(
  data: CertificateData,
  privateKeyBase64: string
): SignedQRPayload {
  const messageBytes = decodeUTF8(JSON.stringify(data));
  const privateKeyBytes = decodeBase64(privateKeyBase64);

  const signatureBytes = nacl.sign.detached(messageBytes, privateKeyBytes);

  return {
    d: data,
    s: encodeBase64(signatureBytes),
  };
}

// ၃။ QR Code မှရလာသော ဒေတာကို Public Key ဖြင့် Offline အတုအစစ်စစ်သည့် Function
export function verifyCertificate(
  payload: SignedQRPayload,
  publicKeyBase64: string
): boolean {
  try {
    const messageBytes = decodeUTF8(JSON.stringify(payload.d));
    const signatureBytes = decodeBase64(payload.s);
    const publicKeyBytes = decodeBase64(publicKeyBase64);

    return nacl.sign.detached.verify(
      messageBytes,
      signatureBytes,
      publicKeyBytes
    );
  } catch {
    return false;
  }
}