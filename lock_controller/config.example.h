// Copy this file to config.h (which git ignores) and fill it in before uploading.

// The shop Wi-Fi the tablet uses. The ESP32 only supports 2.4 GHz networks.
#define WIFI_SSID "shop-wifi-name"
#define WIFI_PASSWORD "shop-wifi-password"

// Shared passphrase, at least 12 characters. Enter exactly the same text in the app under
// Manage > Machines > Key. Anyone who knows it can start machines, so keep it private.
#define LOCK_KEY "change-this-lock-key"

// The last number of the board's address. On any router it takes the router's network with
// this ending (192.168.0.200, 192.168.1.200, ...), so in each shop the app's address is that
// network plus .200. If another device already answers there, it keeps the address the router
// gave and prints an ERR line on serial. Remove this line to always use the router's address.
#define STATIC_HOST 200
