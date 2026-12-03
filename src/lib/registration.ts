export type RegistrationStatus = "open" | "closed" | "not_started" | "expired";

export interface RegistrationWindowResult {
  canRegister: boolean;
  status: RegistrationStatus;
  message: string;
  registrationOpen: boolean;
  startAt: string | null;
  endAt: string | null;
}

function formatDateTimeId(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Makassar",
  }).format(date);
}

/**
 * Evaluates whether public voter registration is currently open based on
 * the operator toggle and optional start/end timestamps.
 */
export function evaluateRegistrationWindow(
  setting: {
    registrationOpen: boolean;
    registrationStartAt: Date | null;
    registrationEndAt: Date | null;
  },
  now = new Date()
): RegistrationWindowResult {
  const startAt = setting.registrationStartAt
    ? setting.registrationStartAt.toISOString()
    : null;
  const endAt = setting.registrationEndAt
    ? setting.registrationEndAt.toISOString()
    : null;

  if (!setting.registrationOpen) {
    return {
      canRegister: false,
      status: "closed",
      message: "Pendaftaran akun penonton saat ini ditutup oleh panitia.",
      registrationOpen: false,
      startAt,
      endAt,
    };
  }

  if (setting.registrationStartAt && now < setting.registrationStartAt) {
    return {
      canRegister: false,
      status: "not_started",
      message: `Pendaftaran belum dibuka. Pendaftaran dibuka mulai ${formatDateTimeId(setting.registrationStartAt)}.`,
      registrationOpen: true,
      startAt,
      endAt,
    };
  }

  if (setting.registrationEndAt && now > setting.registrationEndAt) {
    return {
      canRegister: false,
      status: "expired",
      message: `Batas waktu pendaftaran telah berakhir pada ${formatDateTimeId(setting.registrationEndAt)}.`,
      registrationOpen: true,
      startAt,
      endAt,
    };
  }

  return {
    canRegister: true,
    status: "open",
    message: setting.registrationEndAt
      ? `Pendaftaran dibuka hingga ${formatDateTimeId(setting.registrationEndAt)}.`
      : "Pendaftaran akun penonton sedang dibuka.",
    registrationOpen: true,
    startAt,
    endAt,
  };
}
