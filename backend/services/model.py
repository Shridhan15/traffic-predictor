import torch
import torch.nn as nn


class TrafficLSTM(nn.Module):
    def __init__(
        self,
        input_size: int,
        hidden_size: int = 64,
        num_layers: int = 2,
        dropout: float = 0.2,
    ):
        super().__init__()
        self.lstm = nn.LSTM(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True,
            dropout=dropout,
        )
        self.fc = nn.Linear(hidden_size, 1)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x shape: (batch, lookback, num_features)
        out, _ = self.lstm(x)        # (batch, lookback, hidden_size)
        last_step = out[:, -1, :]    # summary hidden state after final hour
        pred = self.fc(last_step)    # (batch, 1)
        return pred.squeeze(-1)      # (batch,)
