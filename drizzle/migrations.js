import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_inventory_add_on_flag.sql';
import m0002 from './0002_machine_pulses_and_assignment.sql';
import m0003 from './0003_machine_runs_and_top_ups.sql';
import m0004 from './0004_order_receipt_codes.sql';
import m0005 from './0005_expense_recorded_by.sql';
import m0006 from './0006_top_up_lengths.sql';
import m0007 from './0007_prepaid_top_ups.sql';
import m0008 from './0008_machine_cycles.sql';
import m0009 from './0009_top_up_pulses_per_length.sql';
import m0010 from './0010_machine_cycle_table.sql';
import m0011 from './0011_order_override_token.sql';
import m0012 from './0012_dryer_top_up_types.sql';
import m0013 from './0013_machine_running_signal.sql';
import m0014 from './0014_start_signal_wait.sql';
import m0015 from './0015_awaiting_machine_start.sql';
import m0016 from './0016_machine_run_times.sql';
import m0017 from './0017_cloud_outbox.sql';
import m0018 from './0018_cloud_outbox_triggers.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011,
m0012,
m0013,
m0014,
m0015,
m0016,
m0017,
m0018
    }
  }
  