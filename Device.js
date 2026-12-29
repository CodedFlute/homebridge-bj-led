const noble = require("@abandonware/noble");
noble.on("stateChange", (state) => {
  if (state === "poweredOn") {
    noble.startScanningAsync();
  } else {
    if (this.peripheral) this.peripheral.disconnect();
    this.connected = false;
  }
});

function hsvToRgb(h, s, v) {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r, g, b;

  switch (i % 6) {
    case 0:
      [r, g, b] = [v, t, p];
      break;
    case 1:
      [r, g, b] = [q, v, p];
      break;
    case 2:
      [r, g, b] = [p, v, t];
      break;
    case 3:
      [r, g, b] = [p, q, v];
      break;
    case 4:
      [r, g, b] = [t, p, v];
      break;
    default:
      [r, g, b] = [v, p, q];
  }

  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function log(message) {
  console.log(`[@codedflute/homebridge-bj-led-ble]:`, message);
}

module.exports = class Device {
  constructor(uuid) {
    this.uuid = uuid;
    this.connected = false;
    this.power = false;
    this.brightness = 100;
    this.hue = 0;
    this.saturation = 0;
    this.peripheral = undefined;
    this.r = 1;
    this.g = 1;
    this.b = 1;

    noble.on("stateChange", (state) => {
      if (state == "poweredOn") {
        noble.startScanningAsync();
      } else {
        if (this.peripheral) this.peripheral.disconnect();
        this.connected = false;
      }
    });

    noble.on("discover", async (peripheral) => {
      console.log(
        "[@codedflute/homebridge-bj-led-ble]:",
        peripheral.uuid,
        peripheral.advertisement.localName
      );
      if (peripheral.uuid == this.uuid) {
        this.peripheral = peripheral;
        noble.stopScanning();
      }
    });
  }

  async connectAndGetWriteCharacteristics() {
    if (!this.peripheral) {
      noble.startScanningAsync();
      return;
    }
    log(`Connecting to ${this.peripheral.uuid}...`);
    await this.peripheral.connectAsync();
    log(`Connected`);
    this.connected = true;
    const { characteristics } =
      await this.peripheral.discoverSomeServicesAndCharacteristicsAsync(
        ["eea0"],
        ["ee02"]
      );
    this.write = characteristics[0];
  }

  async debounceDisconnect() {
    let timer;
    return () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (this.peripheral) {
          log("Deconnecting...");
          await this.peripheral.disconnectAsync();
          log("Deconnected");
          this.connected = false;
        }
      }, 5000);
    };
  }

  async set_power(status) {
    if (!this.connected) await this.connectAndGetWriteCharacteristics();
    if (this.write) {
      let buffer;
      if (status == true) {
        buffer = Buffer.from(`6996060101ffffff7f`, "hex");
      } else if (status == false) {
        buffer = Buffer.from(`6996020100`, "hex");
      } else {
        throw new TypeError("Power status must be true or false");
      }
      log(buffer);
      this.write.write(buffer, true, (err) => {
        if (err) console.log("Error:", err);
        this.power = status;
        this.debounceDisconnect();
      });
    }
  }

  async set_brightness(level) {
    if (level > 100 || level < 0) return;
    if (!this.connected) await this.connectAndGetWriteCharacteristics();
    if (this.write) {
      this.brightness = level;
      const rgb = hsvToRgb(
        this.hue / 360,
        this.saturation / 100,
        this.brightness / 100
      );
      await this.set_rgb(rgb[0], rgb[1], rgb[2]);
      this.debounceDisconnect();
    };
  }

  async set_rgb(r, g, b) {
    if (!this.connected) await this.connectAndGetWriteCharacteristics();
    if (this.write) {
      const rhex = ("0" + r.toString(16)).slice(-2);
      const ghex = ("0" + g.toString(16)).slice(-2);
      const bhex = ("0" + b.toString(16)).slice(-2);
      const buffer = Buffer.from(`69960502${rhex}${ghex}${bhex}ff`, "hex");
      log(buffer);
      log('testing');
      console.log("Packet sent:", buffer.toString("hex")); // Log the packet sent
      this.write.write(buffer, true, (err) => {
        if (err) console.log("Error:", err);
        this.debounceDisconnect();
      });
    }
  }

  async set_hue(hue) {
    if (!this.connected) await this.connectAndGetWriteCharacteristics();
    if (this.write) {
      this.hue = hue;
      const rgb = hsvToRgb(
        this.hue / 360,
        this.saturation / 100,
        this.brightness / 100
      );
      await this.set_rgb(rgb[0], rgb[1], rgb[2]);
      this.debounceDisconnect();
    }
  }

  async set_saturation(saturation) {
    if (!this.connected) await this.connectAndGetWriteCharacteristics();
    if (this.write) {
      this.saturation = saturation;
      const rgb = hsvToRgb(
        this.hue / 360,
        this.saturation / 100,
        this.brightness / 100
      );
      await this.set_rgb(rgb[0], rgb[1], rgb[2]);
      this.debounceDisconnect();
    }
  }
};