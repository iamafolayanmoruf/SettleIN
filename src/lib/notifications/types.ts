export const notificationCategories = [
  "Airport Pickup",
  "Accommodation",
  "Job Support",
  "UK CV Assistant",
  "Driving Lessons",
  "Help Centre",
  "Payments",
  "Account",
  "System Update",
] as const;

export type NotificationCategory = (typeof notificationCategories)[number];

export type UserNotification = {
  id: string;
  title: string;
  body: string;
  preview: string;
  category: NotificationCategory;
  href: string;
  read: boolean;
  kept: boolean;
  createdAt: string;
};
