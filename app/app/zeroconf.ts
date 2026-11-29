import Zeroconf from "react-native-zeroconf";

import {
  APP_VERSION,
  GROUP_SERVICE_TYPE,
  HASSMIC_PORT,
  MANAGEMENT_PORT,
  WYOMING_PORT,
} from "./constants";
import { Settings } from "./settings";
import { HMLogger } from "./logger";

const Logger = new HMLogger("zeroconf.ts");

class ZeroconfManager_ {
  zeroconf = new Zeroconf();

  StartZeroconf = async () => {
    let zcuuid: string = await Settings.getHMUUID();

    Logger.debug(`Starting HM Zeroconf using UUID ${zcuuid}`);
    this.zeroconf.publishService(
      "hassmic",
      "tcp",
      "local.",
      zcuuid,
      HASSMIC_PORT
    );

    Logger.debug(`Starting Wyoming Zeroconf using UUID ${zcuuid}`);
    this.zeroconf.publishService(
      "wyoming",
      "tcp",
      "local.",
      "wy-" + zcuuid,
      WYOMING_PORT
    );
  };

  StartGroupZeroconf = async () => {
    const zcuuid = await Settings.getHMUUID();
    const name = await Settings.getDeviceName().catch(() => "");

    Logger.debug(`Starting setup group Zeroconf using UUID ${zcuuid}`);
    this.zeroconf.publishService(
      GROUP_SERVICE_TYPE,
      "tcp",
      "local.",
      "hd-" + zcuuid,
      MANAGEMENT_PORT,
      {
        uuid: zcuuid,
        name: name || "HassDisplay",
        version: APP_VERSION,
        port: String(MANAGEMENT_PORT),
      },
    );
  };

  StopGroupZeroconf = async () => {
    const zcuuid = await Settings.getHMUUID();

    Logger.debug(`Stopping setup group Zeroconf`);
    this.zeroconf.unpublishService("hd-" + zcuuid);
  };

  StopZeroconf = async () => {
    let zcuuid: string = await Settings.getHMUUID();

    Logger.debug(`Stopping Zeroconf`);
    this.zeroconf.unpublishService(zcuuid);
    this.zeroconf.unpublishService("wy-" + zcuuid);
  };
}

export const ZeroconfManager: ZeroconfManager_ = new ZeroconfManager_();
