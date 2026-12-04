export type UserRole =
  | "admin"
  | "manager"
  | "attendant"
  | "kitchen"
  | "driver";

export type Permission =
  | "establishment.read"
  | "establishment.write"
  | "users.read"
  | "users.write"
  | "menu.read"
  | "menu.write"
  | "orders.read"
  | "orders.write"
  | "orders.cancel"
  | "kitchen.read"
  | "kitchen.update"
  | "delivery.read"
  | "delivery.update"
  | "reports.read";

export const VALID_ROLES: UserRole[] = [
  "admin",
  "manager",
  "attendant",
  "kitchen",
  "driver",
];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  manager: "Gerente",
  attendant: "Atendente",
  kitchen: "Cozinha",
  driver: "Entregador",
};

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  admin: [
    "establishment.read",
    "establishment.write",
    "users.read",
    "users.write",
    "menu.read",
    "menu.write",
    "orders.read",
    "orders.write",
    "orders.cancel",
    "kitchen.read",
    "kitchen.update",
    "delivery.read",
    "delivery.update",
    "reports.read",
  ],
  manager: [
    "establishment.read",
    "establishment.write",
    "users.read",
    "menu.read",
    "menu.write",
    "orders.read",
    "orders.write",
    "orders.cancel",
    "kitchen.read",
    "kitchen.update",
    "delivery.read",
    "delivery.update",
    "reports.read",
  ],
  attendant: [
    "establishment.read",
    "menu.read",
    "orders.read",
    "orders.write",
    "kitchen.read",
    "delivery.read",
  ],
  kitchen: ["kitchen.read", "kitchen.update", "orders.read"],
  driver: ["delivery.read", "delivery.update", "orders.read"],
};

export function isValidRole(value: string): value is UserRole {
  return VALID_ROLES.includes(value as UserRole);
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
