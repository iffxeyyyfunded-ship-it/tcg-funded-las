"use client";

import { useEffect, useState } from "react";
import { notificationsApi } from "@/lib/api";
import { useNotificationsStore } from "@/stores/notification";

interface Notification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  type: string;
  createdAt: string;
}

export default function NotificationsPage() {
  const { notifications, setNotifications, markAsRead, markAllAsRead } =
    useNotificationsStore();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const response = await notificationsApi.getAll();
      setNotifications(response.data);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await notificationsApi.markRead(id);
      markAsRead(id);
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      markAllAsRead();
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "trade":
        return "📈";
      case "account":
        return "💼";
      case "payment":
        return "💰";
      default:
        return "🔔";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Notifications</h2>
          <p className="text-gray-400">Stay updated on your trading activity</p>
        </div>
        <button
          onClick={handleMarkAllRead}
          className="px-4 py-2 bg-gray-800 text-gray-300 hover:text-white rounded-lg transition-colors"
        >
          Mark all as read
        </button>
      </div>

      <div className="glass p-6 rounded-xl">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-4">🔔</p>
            <p className="text-gray-400">No notifications yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                onClick={() =>
                  !notification.read && handleMarkRead(notification.id)
                }
                className={`p-4 rounded-lg cursor-pointer transition-colors ${
                  notification.read
                    ? "bg-gray-800/30"
                    : "bg-gray-800/70 hover:bg-gray-800"
                }`}
              >
                <div className="flex items-start gap-4">
                  <span className="text-2xl">
                    {getTypeIcon(notification.type)}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <h4
                        className={`font-medium ${notification.read ? "text-gray-400" : "text-white"}`}
                      >
                        {notification.title}
                      </h4>
                      <span className="text-gray-500 text-sm">
                        {new Date(notification.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm">
                      {notification.message}
                    </p>
                  </div>
                  {!notification.read && (
                    <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
